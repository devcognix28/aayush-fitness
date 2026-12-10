// Edge-safe RBAC matrix (no Prisma / Node imports) so middleware.ts can use it.
// Keep `Role` in sync with `enum Role` in prisma/schema.prisma.

export const ROLES = ["SUPER_ADMIN", "GYM_MANAGER", "RECEPTION", "TRAINER", "CONTENT_MANAGER"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "dashboard:read",
  "members:read",
  "members:write",
  "members:delete",
  "plans:read",
  "plans:write",
  "subscriptions:read",
  "subscriptions:write",
  "subscriptions:suspend",
  "payments:read",
  "payments:write",
  "payments:refund",
  "attendance:read",
  "attendance:write",
  "enquiries:read",
  "enquiries:write",
  "enquiries:assign",
  "trials:read",
  "trials:write",
  "workouts:read",
  "workouts:write",
  "progress:read",
  "progress:write",
  "content:read",
  "content:write",
  "notifications:read",
  "staff:manage",
  "audit:read",
  "settings:manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  SUPER_ADMIN: PERMISSIONS,
  GYM_MANAGER: [
    "dashboard:read",
    "members:read", "members:write", "members:delete",
    "plans:read", "plans:write",
    "subscriptions:read", "subscriptions:write", "subscriptions:suspend",
    "payments:read", "payments:write",
    "attendance:read", "attendance:write",
    "enquiries:read", "enquiries:write", "enquiries:assign",
    "trials:read", "trials:write",
    "workouts:read", "workouts:write", "progress:read", "progress:write",
    "content:read", "content:write",
    "notifications:read",
    "audit:read",
  ],
  RECEPTION: [
    "dashboard:read",
    "members:read", "members:write",
    "plans:read",
    "subscriptions:read", "subscriptions:write",
    "payments:read", "payments:write",
    "attendance:read", "attendance:write",
    "enquiries:read", "enquiries:write",
    "trials:read", "trials:write",
    "progress:read",
    "notifications:read",
  ],
  TRAINER: [
    "members:read",
    "plans:read",
    "attendance:read", "attendance:write",
    "trials:read",
    "workouts:read", "workouts:write",
    "progress:read", "progress:write",
  ],
  CONTENT_MANAGER: ["content:read", "content:write", "plans:read", "settings:manage"],
};

export function hasPermission(role: Role | string | null | undefined, permission: Permission): boolean {
  if (!role || !Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) return false;
  return ROLE_PERMISSIONS[role as Role].includes(permission);
}

/**
 * Roles whose data access is limited to members assigned to them (via Trainer.staffId).
 * Enforced in lib/services/scope.ts for workouts and progress.
 */
export const MEMBER_SCOPED_ROLES: readonly Role[] = ["TRAINER"];

/**
 * Route-prefix → permission needed to *view* the admin page. Longest prefix wins.
 * `null` = any signed-in staff member (e.g. change password).
 * Order matters for defaultAdminPath(): later entries are preferred as landing pages.
 */
export const ADMIN_ROUTE_PERMISSIONS: Array<[prefix: string, permission: Permission | null]> = [
  ["/admin/account", null],
  ["/admin/staff", "staff:manage"],
  ["/admin/settings", "settings:manage"],
  ["/admin/testimonials", "content:read"],
  ["/admin/gallery", "content:read"],
  ["/admin/programmes", "content:read"],
  ["/admin/trainers", "content:read"],
  ["/admin/progress", "progress:read"],
  ["/admin/workouts", "workouts:read"],
  ["/admin/members", "members:read"],
  ["/admin/plans", "plans:read"],
  ["/admin/enquiries", "enquiries:read"],
  ["/admin/trials", "trials:read"],
  ["/admin/attendance", "attendance:read"],
  ["/admin/payments", "payments:read"],
  ["/admin/blog", "content:read"], // landing page for CONTENT_MANAGER
  ["/admin", "dashboard:read"],
];

export function permissionForAdminPath(pathname: string): Permission | null {
  const match = ADMIN_ROUTE_PERMISSIONS.filter(([p]) => pathname === p || pathname.startsWith(p + "/")).sort(
    (a, b) => b[0].length - a[0].length,
  )[0];
  return match ? match[1] : null;
}

/** Where to land a user after login if they can't see the dashboard (e.g. TRAINER). */
export function defaultAdminPath(role: Role | string | null | undefined): string {
  for (const [prefix, perm] of [...ADMIN_ROUTE_PERMISSIONS].reverse()) {
    if (perm && hasPermission(role, perm)) return prefix;
  }
  return "/login?error=forbidden";
}
