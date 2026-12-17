/**
 * Returns a normalized URL string if `raw` is an absolute URL that is safe to
 * open as a service launch target, otherwise null. Blocks `javascript:`,
 * `data:`, `file:` and other schemes that could run script or read local data,
 * and URLs with embedded credentials. Plain `http:` only when `allowHttp`.
 */
export function parseServiceUrl(
  raw: string | undefined | null,
  { allowHttp = false }: { allowHttp?: boolean } = {},
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  const ok = url.protocol === "https:" || (allowHttp && url.protocol === "http:");
  if (!ok) return null;
  if (url.username || url.password) return null;
  return url.toString();
}

export const SERVICE_URL_HINT = "Must be a full https:// address with no embedded credentials.";
