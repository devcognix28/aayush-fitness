import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, hasPermission } from "@/lib/rbac";
import { formatINR } from "@/lib/money";
import { formatDateIST, daysBetween } from "@/lib/dates";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { PageHeader, StatusBadge, EmptyRow } from "@/components/admin/ui";
import { CheckInButton, DeleteMemberButton, MemberEditForm, PaymentForm, RenewForm, SuspendControls } from "@/components/admin/forms";

export const metadata = { title: "Member" };

export default async function MemberDetailPage({ params }: { params: { id: string } }) {
  const user = await requirePagePermission("members:read");
  const member = await prisma.member.findFirst({
    where: { id: params.id, deletedAt: null },
    include: {
      assignedTrainer: { select: { fullName: true } },
      subscriptions: { orderBy: { startDate: "desc" }, include: { plan: { select: { name: true } } } },
      payments: { orderBy: { createdAt: "desc" }, take: 20 },
      attendance: { orderBy: { checkInAt: "desc" }, take: 15 },
    },
  });
  if (!member) notFound();

  const now = new Date();
  const current = member.subscriptions.find((s) => s.status === "ACTIVE" && s.startDate <= now && s.endDate >= now);
  const suspended = member.subscriptions.find((s) => s.status === "SUSPENDED");
  const queued = member.subscriptions.filter((s) => s.status === "ACTIVE" && s.startDate > now);

  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(user.role, p);
  const plans = can("subscriptions:write")
    ? await prisma.membershipPlan.findMany({
        where: { isActive: true, deletedAt: null },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true, pricePaise: true, durationDays: true },
      })
    : [];
  const trainers = can("members:write")
    ? await prisma.trainer.findMany({
        where: { deletedAt: null, OR: [{ isActive: true }, { id: member.assignedTrainerId ?? "__none__" }] },
        orderBy: { fullName: "asc" },
        select: { id: true, fullName: true },
      })
    : [];

  return (
    <>
      <Link href="/admin/members" className="text-sm text-brand-grey hover:text-brand-white">← Members</Link>
      <PageHeader title={`${member.firstName} ${member.lastName ?? ""}`.trim()} subtitle={`${member.memberCode} · joined ${formatDateIST(member.joinDate)}`}>
        <a className="btn-ghost" target="_blank" rel="noopener noreferrer" href={buildWhatsAppLink(member.phone, `Hi ${member.firstName}, `)}>WhatsApp</a>
        {can("progress:read") && <Link className="btn-ghost" href={`/admin/members/${member.id}/progress`}>Progress</Link>}
        {can("workouts:read") && <Link className="btn-ghost" href={`/admin/workouts?memberId=${member.id}`}>Workouts</Link>}
        {can("attendance:write") && <CheckInButton memberId={member.id} />}
        {can("members:delete") && <DeleteMemberButton memberId={member.id} />}
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card space-y-2 text-sm">
          <h2 className="mb-2 font-semibold">Profile</h2>
          <p><span className="muted">Mobile:</span> {member.phone}</p>
          <p><span className="muted">Email:</span> {member.email ?? "—"}</p>
          <p><span className="muted">Gender:</span> {member.gender}</p>
          <p><span className="muted">DOB:</span> {formatDateIST(member.dateOfBirth)}</p>
          <p><span className="muted">Trainer:</span> {member.assignedTrainer?.fullName ?? "—"}</p>
          <p><span className="muted">Emergency:</span> {member.emergencyContactName ?? "—"} {member.emergencyContactPhone ?? ""}</p>
          {member.fitnessGoal && <p><span className="muted">Goal:</span> {member.fitnessGoal}</p>}
          {member.address && <p><span className="muted">Address:</span> {member.address}</p>}
          {member.medicalNotes && (
            <p className="rounded-xl bg-amber-500/10 p-3 text-amber-200"><span className="font-semibold">Medical:</span> {member.medicalNotes}</p>
          )}
        </section>

        <section className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold">Membership</h2>
          {current ? (
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <StatusBadge status="ACTIVE" />
              <span className="font-medium">{current.plan.name}</span>
              <span className="muted text-sm">
                until {formatDateIST(current.endDate)} · {daysBetween(now, current.endDate)} days left
              </span>
            </div>
          ) : suspended ? (
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <StatusBadge status="SUSPENDED" />
              <span className="text-sm">{suspended.plan.name} — {suspended.suspensionReason}</span>
            </div>
          ) : (
            <p className="mb-4 text-sm text-red-300">No active membership.</p>
          )}
          {queued.length > 0 && (
            <p className="mb-4 text-sm text-brand-grey">
              Renewal queued: {queued.map((q) => `${q.plan.name} from ${formatDateIST(q.startDate)}`).join(", ")}
            </p>
          )}
          <div className="flex flex-wrap gap-6">
            {can("subscriptions:suspend") && <SuspendControls memberId={member.id} isSuspended={!!suspended} hasActive={!!current} />}
          </div>
          {can("subscriptions:write") && plans.length > 0 && !suspended && (
            <details className="mt-4 rounded-xl border border-white/5 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-brand-orange">Renew / add plan</summary>
              <div className="mt-4"><RenewForm memberId={member.id} plans={plans} /></div>
            </details>
          )}
        </section>
      </div>

      {can("members:write") && (
        <details className="card mt-6">
          <summary className="cursor-pointer text-sm font-semibold text-brand-orange">Edit profile</summary>
          <div className="mt-4">
            <MemberEditForm
              memberId={member.id}
              trainers={trainers}
              initial={{
                firstName: member.firstName,
                lastName: member.lastName ?? "",
                phone: member.phone,
                email: member.email ?? "",
                gender: member.gender,
                dateOfBirth: member.dateOfBirth ? member.dateOfBirth.toISOString().slice(0, 10) : "",
                address: member.address ?? "",
                emergencyContactName: member.emergencyContactName ?? "",
                emergencyContactPhone: member.emergencyContactPhone ?? "",
                medicalNotes: member.medicalNotes ?? "",
                fitnessGoal: member.fitnessGoal ?? "",
                assignedTrainerId: member.assignedTrainerId ?? "",
              }}
            />
          </div>
        </details>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card overflow-x-auto">
          <h2 className="mb-3 font-semibold">Subscription history</h2>
          <table className="table">
            <thead><tr><th>Plan</th><th>Period</th><th>Net</th><th>Status</th></tr></thead>
            <tbody>
              {member.subscriptions.length === 0 && <EmptyRow colSpan={4} />}
              {member.subscriptions.map((s) => (
                <tr key={s.id}>
                  <td>{s.plan.name}</td>
                  <td className="muted">{formatDateIST(s.startDate)} → {formatDateIST(s.endDate)}</td>
                  <td>{formatINR(s.pricePaise - s.discountPaise)}</td>
                  <td><StatusBadge status={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card overflow-x-auto">
          <h2 className="mb-3 font-semibold">Payments</h2>
          <table className="table">
            <thead><tr><th>Receipt</th><th>Amount</th><th>Method</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>
              {member.payments.length === 0 && <EmptyRow colSpan={5} />}
              {member.payments.map((p) => (
                <tr key={p.id}>
                  <td className="font-mono text-xs">{p.receiptNo}</td>
                  <td>{formatINR(p.amountPaise)}</td>
                  <td className="muted">{p.method}</td>
                  <td className="muted">{formatDateIST(p.paidAt ?? p.createdAt)}</td>
                  <td><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {can("payments:write") && (
            <details className="mt-4 rounded-xl border border-white/5 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-brand-orange">Record payment</summary>
              <div className="mt-4">
                <PaymentForm
                  memberId={member.id}
                  subscriptions={member.subscriptions.slice(0, 5).map((s) => ({ id: s.id, label: `${s.plan.name} (${formatDateIST(s.startDate)})` }))}
                />
              </div>
            </details>
          )}
        </section>

        <section className="card overflow-x-auto lg:col-span-2">
          <h2 className="mb-3 font-semibold">Recent attendance</h2>
          <table className="table">
            <thead><tr><th>Check-in</th><th>Check-out</th><th>Method</th></tr></thead>
            <tbody>
              {member.attendance.length === 0 && <EmptyRow colSpan={3} />}
              {member.attendance.map((a) => (
                <tr key={a.id}>
                  <td>{formatDateIST(a.checkInAt, true)}</td>
                  <td className="muted">{a.checkOutAt ? formatDateIST(a.checkOutAt, true) : "—"}</td>
                  <td className="muted">{a.method}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
