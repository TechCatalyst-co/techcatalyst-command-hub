/** Base URL of the Command Center API (Render). Set VITE_API_URL per environment. */
export const API_URL: string = (import.meta.env.VITE_API_URL ?? "http://localhost:8080").replace(
  /\/$/,
  "",
);

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const FRIENDLY: Record<string, string> = {
  unauthenticated: "Your session has ended. Please sign in again.",
  forbidden: "You don't have permission to do that.",
  not_found: "That item no longer exists.",
  internal_error: "Something went wrong on our side. Please try again.",
};

/** JSON fetch with the session cookie. Throws ApiError with a readable message. */
export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: init.method ?? "GET",
      credentials: "include",
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the Command Center API. Check your connection.");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  if (!res.ok) {
    const raw = data.error ?? data.message ?? `Request failed (${res.status})`;
    const msg = FRIENDLY[raw] ?? raw.replace(/^invalid_request: /, "");
    throw new ApiError(res.status, msg);
  }
  return data as T;
}
