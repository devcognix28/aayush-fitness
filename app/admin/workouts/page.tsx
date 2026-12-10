import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, hasPermission } from "@/lib/rbac";
import { formatDateIST } from "@/lib/dates";
import { isMemberScoped, memberScopeWhere, trainerIdForUser, workoutScopeWhere } from "@/lib/services/scope";
import { memberDisplayName } from "@/lib/services/members";
import { PageHeader } from "@/components/admin/ui";
import EditableItem from "@/components/admin/EditableItem";
import WorkoutPlanForm from "@/components/admin/WorkoutPlanForm";
import { ArchiveButton } from "@/components/admin/ResourceForm";

export const metadata = { title: "Workout plans" };

const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export default async function WorkoutsPage({ searchParams }: { searchParams: { memberId?: string } }) {
  const user = await requirePagePermission("workouts:read");
  const canWrite = hasPermission(user.role, "workouts:write");
  const scoped = isMemberScoped(user);
  const linkedTrainer = scoped ? await trainerIdForUser(user.id) : null;

  const planWhere = await workoutScopeWhere(user);
  if (searchParams.memberId) planWhere.memberId = searchParams.memberId;

  const [plans, members, trainers] = await Promise.all([
    prisma.workoutPlan.findMany({
      where: planWhere,
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: {
        member: { select: { id: true, firstName: true, lastName: true, memberCode: true } },
        trainer: { select: { fullName: true } },
        exercises: { orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.member.findMany({
      where: await memberScopeWhere(user),
      orderBy: { firstName: "asc" },
      select: { id: true, firstName: true, lastName: true, memberCode: true },
      take: 1000,
    }),
    scoped ? Promise.resolve([]) : prisma.trainer.findMany({ where: { deletedAt: null, isActive: true }, select: { id: true, fullName: true }, orderBy: { fullName: "asc" } }),
  ]);
  const memberOptions = members.map((m) => ({ id: m.id, label: `${memberDisplayName(m)} · ${m.memberCode}` }));
  const trainerOptions = scoped ? undefined : trainers.map((t) => ({ id: t.id, label: t.fullName }));

  return (
    <>
      <PageHeader title="Workout plans" subtitle={scoped ? "Plans for members assigned to you." : "Plans for all members."}>
        {canWrite && (!scoped || linkedTrainer) && <WorkoutPlanForm collapsedLabel="+ New plan" members={memberOptions} trainers={trainerOptions} />}
      </PageHeader>

      {scoped && !linkedTrainer && (
        <p className="card mb-4 text-sm text-amber-200">Your login isn&apos;t linked to a trainer profile yet, so no members are visible. Ask an admin to link it under Trainers.</p>
      )}

      <form className="mb-4 flex flex-wrap gap-2">
        <select name="memberId" defaultValue={searchParams.memberId ?? ""} className="input w-auto">
          <option value="">All {scoped ? "my " : ""}members</option>
          {memberOptions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <button className="btn-ghost">Filter</button>
      </form>

      <div className="space-y-3">
        {plans.length === 0 && <p className="card text-center text-brand-grey">No workout plans yet.</p>}
        {plans.map((p) => (
          <EditableItem
            key={p.id}
            summary={
              <div>
                <p className="font-medium">{p.title}</p>
                <p className="text-xs text-brand-grey">
                  {p.member ? (
                    <Link className="hover:text-brand-white" href={`/admin/members/${p.member.id}/progress`}>
                      {memberDisplayName(p.member)} · {p.member.memberCode}
                    </Link>
                  ) : (
                    "Template"
                  )}
                  {" · "}
                  {p.trainer?.fullName ?? "no trainer"} · {p.exercises.length} exercises
                  {p.startDate ? ` · ${formatDateIST(p.startDate)} → ${formatDateIST(p.endDate)}` : ""}
                </p>
                {p.goal && <p className="mt-1 text-sm text-brand-grey">Goal: {p.goal}</p>}
              </div>
            }
          >
            <div className="space-y-4">
              {canWrite ? (
                <>
                  <WorkoutPlanForm
                    planId={p.id}
                    members={memberOptions}
                    trainers={trainerOptions}
                    initial={{
                      memberId: p.memberId ?? "",
                      title: p.title,
                      goal: p.goal ?? "",
                      startDate: isoDay(p.startDate),
                      endDate: isoDay(p.endDate),
                      notes: p.notes ?? "",
                      trainerId: p.trainerId ?? "",
                      exercises: p.exercises.map((e) => ({
                        name: e.name,
                        dayLabel: e.dayLabel,
                        sets: e.sets?.toString() ?? "",
                        reps: e.reps ?? "",
                        restSeconds: e.restSeconds?.toString() ?? "",
                        notes: e.notes ?? "",
                      })),
                    }}
                  />
                  <ArchiveButton endpoint={`/api/workouts/${p.id}`} confirmText={`Archive "${p.title}"?`} />
                </>
              ) : (
                <ol className="list-decimal space-y-1 pl-5 text-sm">
                  {p.exercises.map((e) => (
                    <li key={e.id}>
                      <span className="text-brand-grey">{e.dayLabel}:</span> {e.name} — {e.sets ?? "?"}×{e.reps ?? "?"}
                      {e.restSeconds ? `, rest ${e.restSeconds}s` : ""}
                      {e.notes ? ` (${e.notes})` : ""}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </EditableItem>
        ))}
      </div>
    </>
  );
}
