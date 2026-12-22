import { describe, expect, it } from "vitest";
import {
  canAssignRole,
  canManageUser,
  canLaunchService,
  canManageServices,
  canManageSettings,
  hasRole,
  ROLE_RANK,
  serviceAccessBasis,
  type Profile,
  type Service,
  type UserRole,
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
  it("requires assignment below platform admin", () => {
    expect(canLaunchService(user("support_admin"), service())).toBe(false);
    const assigned = { ...user("support_admin"), assignedServiceIds: ["s1"] };
    expect(canLaunchService(assigned, service())).toBe(true);
    expect(canLaunchService(user("platform_admin"), service())).toBe(true);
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

describe("serviceAccessBasis", () => {
  it("explains what decides access", () => {
    const assigned = { ...user("support_admin"), assignedServiceIds: ["s1"] };
    expect(serviceAccessBasis(user("platform_admin"), service())).toBe("role");
    expect(serviceAccessBasis(assigned, service())).toBe("assigned");
    expect(serviceAccessBasis(user("support_admin"), service())).toBe("unassigned");
    expect(serviceAccessBasis({ ...assigned, role: "read_only" }, service())).toBe("role_too_low");
    expect(serviceAccessBasis(assigned, service({ accessType: "admin_only" }))).toBe("admin_only");
  });

  it("always agrees with canLaunchService", () => {
    const roles = Object.keys(ROLE_RANK) as UserRole[];
    for (const role of roles)
      for (const requiredRole of roles)
        for (const accessType of ["direct", "admin_only"] as const)
          for (const assignedServiceIds of [[], ["s1"]]) {
            const u = { ...user(role), assignedServiceIds };
            const s = service({ requiredRole, accessType });
            const reachable = ["role", "assigned"].includes(serviceAccessBasis(u, s));
            expect(reachable).toBe(canLaunchService(u, s));
          }
  });
});

describe("role delegation", () => {
  it("never grants above the actor's own role", () => {
    expect(canAssignRole(user("platform_admin"), "support_admin")).toBe(true);
    expect(canAssignRole(user("platform_admin"), "super_admin")).toBe(false);
    expect(canAssignRole(user("super_admin"), "super_admin")).toBe(true);
    expect(canAssignRole(user("support_admin"), "read_only")).toBe(false);
  });

  it("blocks self-management and managing higher roles", () => {
    const actor = user("platform_admin");
    expect(canManageUser(actor, { id: actor.id, role: "platform_admin" })).toBe(false);
    expect(canManageUser(actor, { id: "x", role: "super_admin" })).toBe(false);
    expect(canManageUser(actor, { id: "x", role: "read_only" })).toBe(true);
  });
});
