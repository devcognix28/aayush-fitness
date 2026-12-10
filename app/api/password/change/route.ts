import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, ApiError } from "@/lib/api";
import { getSessionUser } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { changePasswordSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

// POST /api/password/change — any signed-in staff member changes their own password.
export const POST = handle(async (req) => {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "Authentication required");
  const rl = await rateLimit(`pwchange:${user.id}`, LIMITS.passwordChange.limit, LIMITS.passwordChange.windowMs);
  if (!rl.ok) throw new ApiError(429, "Too many attempts. Please wait a few minutes.");

  const { currentPassword, newPassword } = await parseBody(req, changePasswordSchema);
  const account = await prisma.adminUser.findFirst({ where: { id: user.id, deletedAt: null, isActive: true } });
  if (!account) throw new ApiError(401, "Authentication required");
  if (!(await bcrypt.compare(currentPassword, account.passwordHash))) {
    await writeAudit({ actorId: user.id, action: "auth.password_change_failed", entityType: "AdminUser", entityId: user.id, req });
    throw new ApiError(422, "Current password is incorrect", { fieldErrors: { currentPassword: ["Incorrect password"] } });
  }
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.adminUser.update({ where: { id: user.id }, data: { passwordHash, passwordChangedAt: new Date() } });
    await tx.passwordResetToken.updateMany({ where: { adminUserId: user.id, usedAt: null }, data: { usedAt: new Date() } });
    await writeAudit({ actorId: user.id, action: "auth.password_change", entityType: "AdminUser", entityId: user.id, req }, tx);
  });
  return json({ ok: true });
});
