import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac";
import { formatDateIST } from "@/lib/dates";
import { isMemberScoped, memberScopeWhere } from "@/lib/services/scope";
import { memberDisplayName } from "@/lib/services/members";
import { PageHeader, EmptyRow } from "@/components/admin/ui";

export const metadata = { title: "Progress" };

export default async function ProgressIndexPage({ searchParams }: { searchParams: { q?: string } }) {
  const user = await requirePagePermission("progress:read");
  const scoped = isMemberScoped(user);
  const q = searchParams.q?.trim();
  const where = await memberScopeWhere(user);
  if (q) {
    where.OR = [
      { firstName: { contains: q, mode: "insensitive" } },
      { lastName: { contains: q, mode: "insensitive" } },
      { memberCode: { contains: q.toUpperCase() } },
      { phone: { contains: q } },
    ];
  }
  const members = await prisma.member.findMany({
    where,
    orderBy: { firstName: "asc" },
    take: 200,
    select: {
      id: true, firstName: true, lastName: true, memberCode: true, fitnessGoal: true,
      progress: { orderBy: { recordedAt: "desc" }, take: 1, select: { recordedAt: true, weightKg: true } },
      _count: { select: { progress: true } },
    },
  });

  return (
    <>
      <PageHeader title="Member progress" subtitle={scoped ? "Your assigned members." : "Search any member to view or record progress."} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search name, code or mobile" className="input max-w-sm" />
        <button className="btn-ghost">Search</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Member</th><th>Goal</th><th>Entries</th><th>Last entry</th><th>Last weight</th></tr></thead>
          <tbody>
            {members.length === 0 && <EmptyRow colSpan={5} text={scoped ? "No members are assigned to you yet." : "No members match."} />}
            {members.map((m) => {
              const last = m.progress[0];
              return (
                <tr key={m.id}>
                  <td>
                    <Link href={`/admin/members/${m.id}/progress`} className="font-medium hover:text-brand-orange">{memberDisplayName(m)}</Link>
                    <p className="font-mono text-xs text-brand-grey">{m.memberCode}</p>
                  </td>
                  <td className="muted">{m.fitnessGoal ?? "—"}</td>
                  <td>{m._count.progress}</td>
                  <td className="muted">{last ? formatDateIST(last.recordedAt) : "—"}</td>
                  <td>{last?.weightKg ? `${last.weightKg.toString()} kg` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
