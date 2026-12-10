import { describe, expect, it } from "vitest";
import {
  PERMISSIONS, ROLES, ROLE_PERMISSIONS, hasPermission, permissionForAdminPath, defaultAdminPath, MEMBER_SCOPED_ROLES,
} from "@/lib/permissions";

describe("role permission matrix", () => {
  it("SUPER_ADMIN has every permission", () => {
    for (const p of PERMISSIONS) expect(hasPermission("SUPER_ADMIN", p)).toBe(true);
  });

  it("every role only references known permissions", () => {
    for (const r of ROLES) for (const p of ROLE_PERMISSIONS[r]) expect(PERMISSIONS).toContain(p);
  });

  it("only SUPER_ADMIN can manage staff", () => {
    for (const r of ROLES) expect(hasPermission(r, "staff:manage")).toBe(r === "SUPER_ADMIN");
  });

  it("GYM_MANAGER: members/payments yes, refunds/settings no", () => {
    expect(hasPermission("GYM_MANAGER", "members:delete")).toBe(true);
    expect(hasPermission("GYM_MANAGER", "payments:write")).toBe(true);
    expect(hasPermission("GYM_MANAGER", "payments:refund")).toBe(false);
    expect(hasPermission("GYM_MANAGER", "settings:manage")).toBe(false);
  });

  it("RECEPTION cannot delete members, write content or write workouts", () => {
    expect(hasPermission("RECEPTION", "members:write")).toBe(true);
    expect(hasPermission("RECEPTION", "members:delete")).toBe(false);
    expect(hasPermission("RECEPTION", "content:write")).toBe(false);
    expect(hasPermission("RECEPTION", "workouts:write")).toBe(false);
  });

  it("TRAINER: workouts/progress yes, payments/dashboard no, and is member-scoped", () => {
    expect(hasPermission("TRAINER", "workouts:write")).toBe(true);
    expect(hasPermission("TRAINER", "progress:write")).toBe(true);
    expect(hasPermission("TRAINER", "payments:read")).toBe(false);
    expect(hasPermission("TRAINER", "dashboard:read")).toBe(false);
    expect(MEMBER_SCOPED_ROLES).toEqual(["TRAINER"]);
  });

  it("CONTENT_MANAGER: content + settings only", () => {
    expect(hasPermission("CONTENT_MANAGER", "content:write")).toBe(true);
    expect(hasPermission("CONTENT_MANAGER", "settings:manage")).toBe(true);
    expect(hasPermission("CONTENT_MANAGER", "members:read")).toBe(false);
    expect(hasPermission("CONTENT_MANAGER", "payments:read")).toBe(false);
  });

  it("unknown / missing roles get nothing", () => {
    expect(hasPermission(undefined, "dashboard:read")).toBe(false);
    expect(hasPermission(null, "dashboard:read")).toBe(false);
    expect(hasPermission("HACKER", "dashboard:read")).toBe(false);
    expect(hasPermission("toString", "dashboard:read")).toBe(false);
  });
});

describe("admin route permissions", () => {
  it("longest prefix wins", () => {
    expect(permissionForAdminPath("/admin")).toBe("dashboard:read");
    expect(permissionForAdminPath("/admin/staff")).toBe("staff:manage");
    expect(permissionForAdminPath("/admin/members/abc/progress")).toBe("members:read");
    expect(permissionForAdminPath("/admin/settings")).toBe("settings:manage");
    expect(permissionForAdminPath("/admin/account/password")).toBeNull();
  });

  it("does not match on partial segment", () => {
    expect(permissionForAdminPath("/admin/staffing")).toBe("dashboard:read");
  });

  it("lands each role on a page it can see", () => {
    expect(defaultAdminPath("SUPER_ADMIN")).toBe("/admin");
    expect(defaultAdminPath("RECEPTION")).toBe("/admin");
    expect(defaultAdminPath("CONTENT_MANAGER")).toBe("/admin/blog");
    const trainer = defaultAdminPath("TRAINER");
    expect(trainer.startsWith("/admin/")).toBe(true);
    expect(hasPermission("TRAINER", permissionForAdminPath(trainer)!)).toBe(true);
    expect(defaultAdminPath("NOPE")).toBe("/login?error=forbidden");
  });
});
