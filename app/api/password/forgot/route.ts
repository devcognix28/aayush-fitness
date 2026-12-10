import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, getClientIp, hashIp } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { sendMail, passwordResetEmail } from "@/lib/mailer";
import { appBaseUrl, generateResetToken, resetTokenExpiry, RESET_TOKEN_TTL_MINUTES } from "@/lib/services/password-reset";
import { forgotPasswordSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

const GENERIC = { ok: true, message: "If that email belongs to an active staff account, a reset link is on its way." };

// POST /api/password/forgot — PUBLIC. Always answers the same way (no account enumeration).
export const POST = handle(async (req) => {
  const { email } = await parseBody(req, forgotPasswordSchema);
  const ip = getClientIp(req);
  const ipLimit = await rateLimit(`pwreset:ip:${ip}`, LIMITS.passwordResetIp.limit, LIMITS.passwordResetIp.windowMs);
  if (!ipLimit.ok) return json({ error: "Too many requests. Please try again later." }, 429);
  const emailLimit = await rateLimit(`pwreset:email:${email}`, LIMITS.passwordResetEmail.limit, LIMITS.passwordResetEmail.windowMs);
  if (!emailLimit.ok) return json(GENERIC);

  const user = await prisma.adminUser.findUnique({ where: { email }, include: { staff: true } });
  if (!user || user.deletedAt || !user.isActive || !user.staff.isActive || user.staff.deletedAt) return json(GENERIC);

  const { token, tokenHash } = generateResetToken();
  await prisma.$transaction(async (tx) => {
    // Only the newest link works: invalidate any earlier unused tokens.
    await tx.passwordResetToken.updateMany({ where: { adminUserId: user.id, usedAt: null }, data: { usedAt: new Date() } });
    await tx.passwordResetToken.create({
      data: { adminUserId: user.id, tokenHash, expiresAt: resetTokenExpiry(), requestIpHash: hashIp(ip) },
    });
    await writeAudit({ actorId: user.id, action: "auth.password_reset_requested", entityType: "AdminUser", entityId: user.id, req }, tx);
  });

  const resetUrl = `${appBaseUrl()}/reset-password/${token}`;
  try {
    await sendMail({ to: user.email, ...passwordResetEmail({ name: user.staff.fullName, resetUrl, expiresMinutes: RESET_TOKEN_TTL_MINUTES }) });
  } catch (err) {
    console.error("[password/forgot] email delivery failed", err);
  }
  return json(GENERIC);
});
