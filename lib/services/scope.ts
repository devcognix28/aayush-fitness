import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";
import { MEMBER_SCOPED_ROLES } from "@/lib/permissions";
import type { SessionUser } from "@/lib/rbac";

/**
 * Trainer data scoping. TRAINER accounts only see members assigned to the Trainer profile
 * linked to their Staff record (Trainer.staffId). Everyone else with the permission sees all.
 */
export function isMemberScoped(user: Pick<SessionUser, "role">) {
  return MEMBER_SCOPED_ROLES.includes(user.role);
}

/** Trainer profile id linked to the signed-in staff user, or null. */
export async function trainerIdForUser(userId: string): Promise<string | null> {
  const admin = await prisma.adminUser.findUnique({
    where: { id: userId },
    select: { staff: { select: { trainer: { select: { id: true, deletedAt: true } } } } },
  });
  const trainer = admin?.staff.trainer;
  return trainer && !trainer.deletedAt ? trainer.id : null;
}

/** Prisma `where` for members this user may see (always excludes soft-deleted). */
export async function memberScopeWhere(user: SessionUser): Promise<Prisma.MemberWhereInput> {
  if (!isMemberScoped(user)) return { deletedAt: null };
  const trainerId = await trainerIdForUser(user.id);
  // No linked trainer profile → sees nobody (deny by default).
  return { deletedAt: null, assignedTrainerId: trainerId ?? "__none__" };
}

/** Throws 404 (not 403, to avoid leaking existence) if the member is outside the user's scope. */
export async function assertMemberInScope(user: SessionUser, memberId: string) {
  const where = await memberScopeWhere(user);
  const member = await prisma.member.findFirst({ where: { ...where, id: memberId } });
  if (!member) throw new ApiError(404, "Member not found");
  return member;
}

/** Workout plans visible to the user. */
export async function workoutScopeWhere(user: SessionUser): Promise<Prisma.WorkoutPlanWhereInput> {
  const memberWhere = await memberScopeWhere(user);
  return { deletedAt: null, member: memberWhere };
}
