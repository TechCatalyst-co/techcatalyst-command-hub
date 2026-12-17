import { describe, expect, it } from "vitest";
import { parseServiceUrl } from "./url";
import { serviceInputSchema } from "./schemas";

describe("parseServiceUrl", () => {
  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "https://user:pass@example.com",
    "//example.com",
    "example.com",
    "",
  ])("rejects %s", (input) => {
    expect(parseServiceUrl(input)).toBeNull();
  });

  it("accepts https and normalizes", () => {
    expect(parseServiceUrl("  https://Example.com/app ")).toBe("https://example.com/app");
  });

  it("only accepts http when allowed", () => {
    expect(parseServiceUrl("http://localhost:3000")).toBeNull();
    expect(parseServiceUrl("http://localhost:3000", { allowHttp: true })).toBe(
      "http://localhost:3000/",
    );
  });
});

describe("serviceInputSchema", () => {
  const base = {
    name: "LeadHub",
    description: "CRM",
    category: "CRM Platforms",
    status: "active",
    environment: "production",
    accessType: "direct",
    requiredRole: "support_admin",
  };

  it("accepts a valid service", () => {
    const parsed = serviceInputSchema.parse({ ...base, serviceUrl: "https://leadhub.example" });
    expect(parsed.serviceUrl).toBe("https://leadhub.example/");
    expect(parsed.tags).toEqual([]);
  });

  it("rejects a script URL", () => {
    expect(serviceInputSchema.safeParse({ ...base, serviceUrl: "javascript:x" }).success).toBe(
      false,
    );
  });
});
