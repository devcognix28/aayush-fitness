import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import type { SessionUser } from "@/lib/rbac";
import { isMemberScoped, trainerIdForUser } from "@/lib/services/scope";

type Tx = Prisma.TransactionClient;

export type ExerciseInput = {
  name: string;
  dayLabel: string;
  sets?: number | null;
  reps?: string | null;
  restSeconds?: number | null;
  notes?: string | null;
  sortOrder?: number;
};

/** Normalise exercise rows: keep given order, fill sortOrder from position. */
export function toExerciseRows(exercises: ExerciseInput[]) {
  return exercises.map((e, i) => ({
    name: e.name,
    dayLabel: e.dayLabel,
    sets: e.sets ?? null,
    reps: e.reps ?? null,
    restSeconds: e.restSeconds ?? null,
    notes: e.notes ?? null,
    sortOrder: e.sortOrder ?? i,
  }));
}

/**
 * Which trainer owns a new/edited plan:
 *  • TRAINER accounts → always their own profile (must be linked).
 *  • Others → the requested trainer, else the member's assigned trainer, else none.
 */
export async function resolvePlanTrainerId(
  tx: Tx,
  user: SessionUser,
  member: { assignedTrainerId: string | null },
  requested: string | null | undefined,
): Promise<string | null> {
  if (isMemberScoped(user)) {
    const own = await trainerIdForUser(user.id);
    if (!own) throw new ApiError(403, "Your login isn't linked to a trainer profile yet. Ask an admin to link it.");
    return own;
  }
  if (requested) {
    const t = await tx.trainer.findFirst({ where: { id: requested, deletedAt: null } });
    if (!t) throw new ApiError(422, "Trainer not found");
    return t.id;
  }
  return member.assignedTrainerId;
}
