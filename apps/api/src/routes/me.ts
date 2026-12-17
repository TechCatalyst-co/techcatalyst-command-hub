import { Hono } from "hono";
import type { AppEnv } from "../context";

export function meRoutes() {
  return new Hono<AppEnv>().get("/", (c) =>
    c.json({ user: c.get("user"), tenant: c.get("tenant") }),
  );
}
