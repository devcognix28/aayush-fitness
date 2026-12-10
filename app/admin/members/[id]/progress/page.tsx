import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, hasPermission } from "@/lib/rbac";
import { formatDateIST } from "@/lib/dates";
import { memberScopeWhere } from "@/lib/services/scope";
import { memberDisplayName } from "@/lib/services/members";
import { PROGRESS_FIELDS } from "@/lib/admin-fields";
import { PageHeader, EmptyRow } from "@/components/admin/ui";
import ResourceForm from "@/components/admin/ResourceForm";
import WeightChart from "@/components/admin/WeightChart";

export const metadata = { title: "Member progress" };

const n = (v: { toNumber(): number } | null) => (v == null ? null : v.toNumber());
const show = (v: number | null, unit = "") => (v == null ? "—" : `${v}${unit}`);

export default async function MemberProgressPage({ params }: { params: { id: string } }) {
  const user = await requirePagePermission("progress:read");
  const member = await prisma.member.findFirst({
    where: { ...(await memberScopeWhere(user)), id: params.id },
    select: { id: true, firstName: true, lastName: true, memberCode: true, fitnessGoal: true },
  });
  if (!member) notFound();

  const entries = await prisma.memberProgress.findMany({
    where: { memberId: member.id },
    orderBy: { recordedAt: "asc" },
    take: 500,
    include: { recordedBy: { select: { staff: { select: { fullName: true } } } } },
  });
  const rows = entries.map((e) => ({
    ...e,
    weightKg: n(e.weightKg),
    bodyFatPct: n(e.bodyFatPct),
    chestCm: n(e.chestCm),
    waistCm: n(e.waistCm),
    hipsCm: n(e.hipsCm),
    armsCm: n(e.armsCm),
    thighsCm: n(e.thighsCm),
  }));
  const weightPoints = rows.filter((r) => r.weightKg != null).map((r) => ({ date: r.recordedAt, weightKg: r.weightKg! }));
  const canWrite = hasPermission(user.role, "progress:write");
  const canSeeMember = hasPermission(user.role, "members:read");

  return (
    <>
      {canSeeMember ? (
        <Link href={`/admin/members/${member.id}`} className="text-sm text-brand-grey hover:text-brand-white">← {memberDisplayName(member)}</Link>
      ) : (
        <Link href="/admin/progress" className="text-sm text-brand-grey hover:text-brand-white">← Progress</Link>
      )}
      <PageHeader title={`Progress · ${memberDisplayName(member)}`} subtitle={`${member.memberCode}${member.fitnessGoal ? ` · Goal: ${member.fitnessGoal}` : ""}`} />

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold">Weight trend</h2>
          <WeightChart points={weightPoints} />
        </section>
        {canWrite && (
          <section className="card">
            <h2 className="mb-3 font-semibold">Add entry</h2>
            <ResourceForm
              endpoint={`/api/members/${member.id}/progress`}
              fields={PROGRESS_FIELDS.map((f) => ({ ...f, span: f.type === "textarea" ? 4 : 2 }))}
              initial={{ recordedAt: new Date().toISOString() }}
              submitLabel="Save entry"
              successMessage="Progress saved"
            />
          </section>
        )}
      </div>

      <section className="card mt-6 overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr><th>Date</th><th>Weight</th><th>Body fat</th><th>Chest</th><th>Waist</th><th>Hips</th><th>Arms</th><th>Thighs</th><th>Notes</th><th>By</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <EmptyRow colSpan={10} text="No progress entries yet." />}
            {[...rows].reverse().map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{formatDateIST(r.recordedAt)}</td>
                <td>{show(r.weightKg, " kg")}</td>
                <td>{show(r.bodyFatPct, "%")}</td>
                <td className="muted">{show(r.chestCm)}</td>
                <td className="muted">{show(r.waistCm)}</td>
                <td className="muted">{show(r.hipsCm)}</td>
                <td className="muted">{show(r.armsCm)}</td>
                <td className="muted">{show(r.thighsCm)}</td>
                <td className="max-w-xs text-xs text-brand-grey">{r.notes ?? ""}</td>
                <td className="text-xs text-brand-grey">{r.recordedBy?.staff.fullName ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
