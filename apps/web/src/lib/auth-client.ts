import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";
import { API_URL } from "./api";

/** Talks to Better Auth on the API (cookie-based, credentials included). */
export const authClient = createAuthClient({
  baseURL: `${API_URL}/api/auth`,
  plugins: [twoFactorClient()],
});
