import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, ApiError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { staffUpdateSchema } from "@/lib/validators";

type Ctx = { params: { id: string } };
export const dynamic = "force-dynamic";

async function getLiveStaff(id: string) {
  const staff = await prisma.staff.findFirst({ where: { id, deletedAt: null }, include: { adminUser: true } });
  if (!staff) throw new ApiError(404, "Staff member not found");
  return staff;
}

/** Never leave the gym without an active SUPER_ADMIN. */
async function assertAnotherSuperAdmin(exceptStaffId: string) {
  const others = await prisma.staff.count({
    where: { id: { not: exceptStaffId }, role: "SUPER_ADMIN", isActive: true, deletedAt: null, adminUser: { isActive: true, deletedAt: null } },
  });
  if (others === 0) throw new ApiError(422, "At least one active Super Admin must remain");
}

export const GET = handle<Ctx>(async (_req, { params }) => {
  await requirePermission("staff:manage");
  const { adminUser, ...staff } = await getLiveStaff(params.id);
  return json({ ...staff, adminUser: adminUser && { id: adminUser.id, email: adminUser.email, isActive: adminUser.isActive, lastLoginAt: adminUser.lastLoginAt } });
});

// PATCH — edit profile, change role, deactivate/reactivate (isActive also toggles the login).
// Role/active changes take effect on the user's next login (JWT sessions, 12h max).
export const PATCH = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("staff:manage");
  const data = await parseBody(req, staffUpdateSchema);
  const before = await getLiveStaff(params.id);
  const isSelf = before.adminUser?.id === user.id;

  const demoting = data.role !== undefined && data.role !== "SUPER_ADMIN" && before.role === "SUPER_ADMIN";
  const deactivating = data.isActive === false && before.isActive;
  if (isSelf && (demoting || deactivating)) throw new ApiError(422, "You can't demote or deactivate your own account");
  if ((demoting || deactivating) && before.role === "SUPER_ADMIN") await assertAnotherSuperAdmin(before.id);

  const staff = await prisma.$transaction(async (tx) => {
    const updated = await tx.staff.update({ where: { id: params.id }, data });
    if (data.isActive !== undefined && before.adminUser) {
      await tx.adminUser.update({
        where: { id: before.adminUser.id },
        data: { isActive: data.isActive, ...(data.isActive ? { failedLoginCount: 0, lockedUntil: null } : {}) },
      });
    }
    const action = data.role && data.role !== before.role ? "staff.role_change" : deactivating ? "staff.deactivate" : data.isActive && !before.isActive ? "staff.reactivate" : "staff.update";
    await writeAudit(
      {
        actorId: user.id,
        action,
        entityType: "Staff",
        entityId: params.id,
        metadata: { before: { role: before.role, isActive: before.isActive }, changes: { ...data } },
        req,
      },
      tx,
    );
    return updated;
  });
  return json(staff);
});

// DELETE — soft delete: archives the staff record and disables the login. Audit history stays intact.
export const DELETE = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("staff:manage");
  const before = await getLiveStaff(params.id);
  if (before.adminUser?.id === user.id) throw new ApiError(422, "You can't archive your own account");
  if (before.role === "SUPER_ADMIN") await assertAnotherSuperAdmin(before.id);
  await prisma.$transaction(async (tx) => {
    const now = new Date();
    await tx.staff.update({ where: { id: params.id }, data: { deletedAt: now, isActive: false } });
    if (before.adminUser) await tx.adminUser.update({ where: { id: before.adminUser.id }, data: { deletedAt: now, isActive: false } });
    await writeAudit({ actorId: user.id, action: "staff.delete", entityType: "Staff", entityId: params.id, req }, tx);
  });
  return json({ ok: true });
});
