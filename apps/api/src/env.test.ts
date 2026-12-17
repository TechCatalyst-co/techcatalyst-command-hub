import { describe, expect, it } from "vitest";
import { loadEnv } from "./env";

describe("loadEnv", () => {
  it("parses a valid environment", () => {
    const env = loadEnv({
      MONGODB_URI: "mongodb+srv://u:p@cluster.example.net",
      WEB_ORIGINS: "https://commandcenter.techcatalyst.co, http://localhost:3000",
    });
    expect(env.PORT).toBe(8080);
    expect(env.WEB_ORIGINS).toEqual([
      "https://commandcenter.techcatalyst.co",
      "http://localhost:3000",
    ]);
  });

  it("fails fast without a database URI", () => {
    expect(() => loadEnv({ WEB_ORIGINS: "https://x.example" })).toThrow(/MONGODB_URI/);
  });
});
