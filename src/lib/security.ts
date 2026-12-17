/**
 * Client-side safety helpers. These are defence in depth only: every check
 * here must also be enforced by the API once the backend is in place.
 */

const ALLOWED_PROTOCOLS = new Set(["https:"]);
const DEV_PROTOCOLS = new Set(["https:", "http:"]);

/**
 * Returns a normalized URL string if `raw` is an absolute http(s) URL that is
 * safe to open, otherwise null. Blocks `javascript:`, `data:`, `file:` and
 * other schemes that could run script or read local data when launched.
 * Plain `http:` is only accepted in development builds.
 */
export function parseServiceUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  const allowed = import.meta.env.DEV ? DEV_PROTOCOLS : ALLOWED_PROTOCOLS;
  if (!allowed.has(url.protocol)) return null;
  if (url.username || url.password) return null; // no embedded credentials
  return url.toString();
}

export const SERVICE_URL_HINT = "Must be a full https:// address with no embedded credentials.";
