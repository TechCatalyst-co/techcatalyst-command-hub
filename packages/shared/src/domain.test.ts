import { describe, expect, it } from "vitest";
import {
  canLaunchService,
  canManageServices,
  canManageSettings,
  hasRole,
  type Profile,
  type Service,
} from "./domain";

const user = (role: Profile["role"], status: Profile["status"] = "active"): Profile => ({
  id: "u1",
  tenantId: "t1",
  fullName: "Test",
  email: "t@example.com",
  role,
  status,
  createdAt: "",
  assignedServiceIds: [],
});

const service = (over: Partial<Service> = {}): Service => ({
  id: "s1",
  tenantId: "t1",
  name: "Svc",
  description: "",
  category: "Internal Tools",
  serviceUrl: "https://example.com",
  status: "active",
  health: "online",
  environment: "production",
  accessType: "direct",
  requiredRole: "support_admin",
  tags: [],
  createdAt: "",
  updatedAt: "",
  ...over,
});

describe("role matrix", () => {
  it("ranks roles", () => {
    expect(hasRole(user("super_admin"), "platform_admin")).toBe(true);
    expect(hasRole(user("read_only"), "support_admin")).toBe(false);
    expect(hasRole(null, "read_only")).toBe(false);
  });

  it("limits management to platform admins and above", () => {
    expect(canManageServices(user("platform_admin"))).toBe(true);
    expect(canManageServices(user("support_admin"))).toBe(false);
    expect(canManageSettings(user("billing_admin"))).toBe(false);
  });
});

describe("canLaunchService", () => {
  it("allows a sufficient active user", () => {
    expect(canLaunchService(user("support_admin"), service())).toBe(true);
  });
  it("blocks suspended users", () => {
    expect(canLaunchService(user("super_admin", "suspended"), service())).toBe(false);
  });
  it("blocks disabled and coming-soon services", () => {
    expect(canLaunchService(user("super_admin"), service({ status: "disabled" }))).toBe(false);
    expect(canLaunchService(user("super_admin"), service({ status: "coming_soon" }))).toBe(false);
  });
  it("requires platform admin for admin-only services", () => {
    const svc = service({ accessType: "admin_only", requiredRole: "read_only" });
    expect(canLaunchService(user("support_admin"), svc)).toBe(false);
    expect(canLaunchService(user("platform_admin"), svc)).toBe(true);
  });
});
