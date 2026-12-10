import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, ApiError } from "@/lib/api";
import { requirePermission, type SessionUser } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { workoutScopeWhere } from "@/lib/services/scope";
import { resolvePlanTrainerId, toExerciseRows } from "@/lib/services/workouts";
import { workoutUpdateSchema } from "@/lib/validators";

type Ctx = { params: { id: string } };
export const dynamic = "force-dynamic";

async function getScoped(user: SessionUser, id: string) {
  const where = await workoutScopeWhere(user);
  const plan = await prisma.workoutPlan.findFirst({
    where: { ...where, id },
    include: {
      member: { select: { id: true, firstName: true, lastName: true, memberCode: true, assignedTrainerId: true } },
      trainer: { select: { id: true, fullName: true } },
      exercises: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!plan) throw new ApiError(404, "Workout plan not found");
  return plan;
}

export const GET = handle<Ctx>(async (_req, { params }) => {
  const user = await requirePermission("workouts:read");
  return json(await getScoped(user, params.id));
});

// PATCH — if `exercises` is sent, the plan's exercise list is replaced as a whole.
export const PATCH = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("workouts:write");
  const { exercises, trainerId: requestedTrainer, ...data } = await parseBody(req, workoutUpdateSchema);
  const before = await getScoped(user, params.id);

  const plan = await prisma.$transaction(async (tx) => {
    const trainerId =
      requestedTrainer !== undefined && before.member ? await resolvePlanTrainerId(tx, user, before.member, requestedTrainer) : undefined;
    if (exercises) {
      await tx.workoutExercise.deleteMany({ where: { workoutPlanId: params.id } });
      await tx.workoutExercise.createMany({ data: toExerciseRows(exercises).map((e) => ({ ...e, workoutPlanId: params.id })) });
    }
    const updated = await tx.workoutPlan.update({
      where: { id: params.id },
      data: { ...data, ...(trainerId !== undefined ? { trainerId } : {}) },
      include: { exercises: { orderBy: { sortOrder: "asc" } } },
    });
    await writeAudit(
      {
        actorId: user.id,
        action: "workout.update",
        entityType: "WorkoutPlan",
        entityId: params.id,
        metadata: { changed: Object.keys(data).filter((k) => (data as Record<string, unknown>)[k] !== undefined), exercisesReplaced: exercises?.length ?? null },
        req,
      },
      tx,
    );
    return updated;
  });
  return json(plan);
});

export const DELETE = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("workouts:write");
  await getScoped(user, params.id);
  await prisma.$transaction(async (tx) => {
    await tx.workoutPlan.update({ where: { id: params.id }, data: { deletedAt: new Date() } });
    await writeAudit({ actorId: user.id, action: "workout.delete", entityType: "WorkoutPlan", entityId: params.id, req }, tx);
  });
  return json({ ok: true });
});
