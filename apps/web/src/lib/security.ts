import { parseServiceUrl as parse } from "@techcatalyst/shared";

export { SERVICE_URL_HINT } from "@techcatalyst/shared";

/**
 * Client-side URL check (defence in depth; the API validates again).
 * Plain http:// is accepted only in development builds.
 */
export function parseServiceUrl(raw: string | undefined | null): string | null {
  return parse(raw, { allowHttp: import.meta.env.DEV });
}
