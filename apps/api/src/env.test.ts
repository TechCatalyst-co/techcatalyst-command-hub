import { describe, expect, it } from "vitest";
import { loadEnv } from "./env";

describe("loadEnv", () => {
  it("parses a valid environment", () => {
    const env = loadEnv({
      MONGODB_URI: "mongodb+srv://u:p@cluster.example.net",
      API_URL: "https://api.commandcenter.techcatalyst.co/",
      BETTER_AUTH_SECRET: "x".repeat(32),
      WEB_ORIGINS: "https://commandcenter.techcatalyst.co, http://localhost:3000",
    });
    expect(env.PORT).toBe(8080);
    expect(env.API_URL).toBe("https://api.commandcenter.techcatalyst.co");
    expect(env.WEB_ORIGINS).toEqual([
      "https://commandcenter.techcatalyst.co",
      "http://localhost:3000",
    ]);
  });

  it("fails fast without a database URI", () => {
    expect(() => loadEnv({ WEB_ORIGINS: "https://x.example" })).toThrow(/MONGODB_URI/);
  });
});

it("requires Resend in production", () => {
  expect(() =>
    loadEnv({
      NODE_ENV: "production",
      MONGODB_URI: "mongodb+srv://x",
      API_URL: "https://api.example.com",
      BETTER_AUTH_SECRET: "x".repeat(32),
      WEB_ORIGINS: "https://x.example",
    }),
  ).toThrow(/RESEND_API_KEY/);
});
