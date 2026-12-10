import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, ApiError } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth";
import { hashResetToken } from "@/lib/services/password-reset";
import { resetPasswordSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

const INVALID = "This reset link is invalid or has expired. Request a new one.";

// POST /api/password/reset — PUBLIC. Consumes a single-use token (expires after 1 hour).
export const POST = handle(async (req) => {
  const { token, password } = await parseBody(req, resetPasswordSchema);
  const tokenHash = hashResetToken(token);
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash }, include: { adminUser: { include: { staff: true } } } });
  const u = record?.adminUser;
  if (!record || record.usedAt || record.expiresAt < new Date() || !u || u.deletedAt || !u.isActive || !u.staff.isActive) {
    throw new ApiError(400, INVALID);
  }
  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    // Atomic single-use guard: only one concurrent request can flip usedAt.
    const consumed = await tx.passwordResetToken.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: new Date() } });
    if (consumed.count !== 1) throw new ApiError(400, INVALID);
    await tx.adminUser.update({
      where: { id: u.id },
      data: { passwordHash, passwordChangedAt: new Date(), failedLoginCount: 0, lockedUntil: null },
    });
    await tx.passwordResetToken.updateMany({ where: { adminUserId: u.id, usedAt: null }, data: { usedAt: new Date() } });
    await writeAudit({ actorId: u.id, action: "auth.password_reset", entityType: "AdminUser", entityId: u.id, req }, tx);
  });
  return json({ ok: true });
});
