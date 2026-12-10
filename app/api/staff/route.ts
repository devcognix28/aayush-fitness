import { prisma } from "@/lib/prisma";
import { handle, json, parseBody } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth";
import { staffCreateSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

const staffSelect = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  designation: true,
  isActive: true,
  joinedAt: true,
  createdAt: true,
  adminUser: { select: { id: true, email: true, isActive: true, lastLoginAt: true, lockedUntil: true } },
  trainer: { select: { id: true, fullName: true } },
} as const;

// GET /api/staff — SUPER_ADMIN only (staff:manage)
export const GET = handle(async () => {
  await requirePermission("staff:manage");
  const items = await prisma.staff.findMany({
    where: { deletedAt: null },
    orderBy: [{ isActive: "desc" }, { fullName: "asc" }],
    select: staffSelect,
  });
  return json({ items });
});

// POST /api/staff — creates Staff + linked AdminUser login (bcrypt cost 12) in one transaction.
export const POST = handle(async (req) => {
  const user = await requirePermission("staff:manage");
  const { password, ...data } = await parseBody(req, staffCreateSchema);
  const passwordHash = await hashPassword(password);

  const staff = await prisma.$transaction(async (tx) => {
    const created = await tx.staff.create({
      data: {
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        role: data.role,
        designation: data.designation,
        joinedAt: data.joinedAt ?? new Date(),
        adminUser: { create: { email: data.email, passwordHash, passwordChangedAt: new Date() } },
      },
      select: staffSelect,
    });
    await writeAudit(
      {
        actorId: user.id,
        action: "staff.create",
        entityType: "Staff",
        entityId: created.id,
        metadata: { email: data.email, role: data.role, adminUserId: created.adminUser?.id ?? null },
        req,
      },
      tx,
    );
    return created;
  });
  return json(staff, 201);
});
