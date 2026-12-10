import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, parseQuery } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { assertMemberInScope, workoutScopeWhere } from "@/lib/services/scope";
import { resolvePlanTrainerId, toExerciseRows } from "@/lib/services/workouts";
import { workoutCreateSchema, workoutListQuery } from "@/lib/validators";

export const dynamic = "force-dynamic";

// GET /api/workouts?memberId= — trainers only see plans for their assigned members.
export const GET = handle(async (req) => {
  const user = await requirePermission("workouts:read");
  const { memberId, page, pageSize } = parseQuery(req, workoutListQuery);
  const where = await workoutScopeWhere(user);
  if (memberId) where.memberId = memberId;
  const [items, total] = await Promise.all([
    prisma.workoutPlan.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        member: { select: { id: true, firstName: true, lastName: true, memberCode: true } },
        trainer: { select: { id: true, fullName: true } },
        exercises: { orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.workoutPlan.count({ where }),
  ]);
  return json({ items, total, page, pageSize });
});

export const POST = handle(async (req) => {
  const user = await requirePermission("workouts:write");
  const { exercises, trainerId: requestedTrainer, ...data } = await parseBody(req, workoutCreateSchema);
  const member = await assertMemberInScope(user, data.memberId);

  const plan = await prisma.$transaction(async (tx) => {
    const trainerId = await resolvePlanTrainerId(tx, user, member, requestedTrainer);
    const created = await tx.workoutPlan.create({
      data: { ...data, trainerId, exercises: { create: toExerciseRows(exercises) } },
      include: { exercises: { orderBy: { sortOrder: "asc" } } },
    });
    await writeAudit(
      {
        actorId: user.id,
        action: "workout.create",
        entityType: "WorkoutPlan",
        entityId: created.id,
        metadata: { memberId: data.memberId, trainerId, exercises: exercises.length },
        req,
      },
      tx,
    );
    return created;
  });
  return json(plan, 201);
});
