import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

/** Result of one HTTP probe. `ok` means the service answered without a server error. */
export interface ProbeResult {
  ok: boolean;
  latencyMs: number;
  statusCode?: number;
  error?: string;
}

export interface ProbeOptions {
  timeoutMs?: number;
  /** Tests only: allow loopback/private targets and plain http. */
  allowPrivate?: boolean;
}

export type Probe = (url: string, opts?: ProbeOptions) => Promise<ProbeResult>;

const USER_AGENT = "TechCatalyst-CommandCenter-HealthCheck/1.0";

/**
 * Addresses the checker must never reach: anything internal to Render's
 * network, the host, cloud metadata endpoints, or non-routable space. Service
 * URLs are entered by admins, so this keeps the checker from being turned
 * into a way to scan or call internal systems (SSRF).
 */
const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, incl. cloud metadata 169.254.169.254
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, incl. broadcast
] as const) {
  blocked.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  ["::", 128], // unspecified
  ["::1", 128], // loopback
  ["64:ff9b::", 96], // NAT64, can embed internal IPv4
  ["100::", 64], // discard
  ["2001:db8::", 32], // documentation
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["ff00::", 8], // multicast
] as const) {
  blocked.addSubnet(net, prefix, "ipv6");
}

/** True when an IP address is internal or otherwise not a public destination. */
export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return blocked.check(address, "ipv4");
  if (family === 6) {
    const lower = address.toLowerCase();
    // IPv4-mapped (::ffff:10.0.0.1) and IPv4-compatible forms: judge the embedded IPv4.
    const mapped = lower.match(/^::(?:ffff:)?(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return blocked.check(mapped[1]!, "ipv4");
    return blocked.check(lower, "ipv6");
  }
  return true;
}

/**
 * DNS lookup that refuses internal addresses. It runs inside the socket
 * connect, so the address we check is the address we connect to (no DNS
 * rebinding window between check and use).
 */
function guardedLookup(allowPrivate: boolean): LookupFunction {
  return (hostname, options, callback) => {
    dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err, "", 0);
      const list = addresses as LookupAddress[];
      const safe = allowPrivate ? list : list.filter((a) => !isBlockedAddress(a.address));
      if (!safe.length) {
        const e = Object.assign(new Error(`Blocked address for ${hostname}`), {
          code: "EBLOCKED",
        });
        return callback(e, "", 0);
      }
      if (options.all) return callback(null, safe as never, 0);
      callback(null, safe[0]!.address, safe[0]!.family);
    });
  };
}

/**
 * Sends a GET and times the response headers. Redirects aren't followed, and
 * the body is discarded. 5xx, timeouts, and connection errors count as down;
 * everything else (incl. 3xx and 401/403 from login-protected apps) means the
 * service is answering.
 */
export const probe: Probe = (rawUrl, opts = {}) => {
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const allowPrivate = opts.allowPrivate ?? false;
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);

  return new Promise((resolve) => {
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      return resolve({ ok: false, latencyMs: 0, error: "Invalid URL" });
    }
    const isHttps = url.protocol === "https:";
    if (!isHttps && !(allowPrivate && url.protocol === "http:")) {
      return resolve({ ok: false, latencyMs: 0, error: "Only https URLs are checked" });
    }
    if (url.username || url.password) {
      return resolve({ ok: false, latencyMs: 0, error: "URLs with credentials aren't checked" });
    }
    // A literal IP skips DNS, so check it here too.
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (!allowPrivate && isIP(host) && isBlockedAddress(host)) {
      return resolve({ ok: false, latencyMs: 0, error: "Blocked address" });
    }

    let settled = false;
    // Assigned once the request exists; finish() only runs after that.
    const state: { timer?: NodeJS.Timeout } = {};
    const finish = (r: ProbeResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(state.timer);
      resolve(r);
    };

    const req = (isHttps ? https : http).request(
      url,
      {
        method: "GET",
        headers: { "user-agent": USER_AGENT, accept: "*/*" },
        lookup: guardedLookup(allowPrivate),
        agent: false,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        res.destroy();
        finish({
          ok: status > 0 && status < 500,
          latencyMs: elapsed(),
          statusCode: status,
          error: status >= 500 ? `HTTP ${status}` : undefined,
        });
      },
    );
    // Hard cap on the whole request (DNS, connect, TLS, headers).
    state.timer = setTimeout(
      () => req.destroy(new Error(`Timed out after ${timeoutMs}ms`)),
      timeoutMs,
    );
    req.on("error", (err: NodeJS.ErrnoException) => {
      const message =
        err.code === "EBLOCKED"
          ? "Blocked address"
          : err.code === "ENOTFOUND"
            ? "DNS lookup failed"
            : err.message;
      finish({ ok: false, latencyMs: elapsed(), error: message.slice(0, 200) });
    });
    req.end();
  });
};
