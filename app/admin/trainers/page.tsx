import { prisma } from "@/lib/prisma";
import { requirePagePermission, hasPermission } from "@/lib/rbac";
import { initialFrom, trainerFields } from "@/lib/admin-fields";
import { PageHeader } from "@/components/admin/ui";
import EditableItem from "@/components/admin/EditableItem";
import ResourceForm, { ArchiveButton, PatchToggle } from "@/components/admin/ResourceForm";

export const metadata = { title: "Trainers" };

export default async function TrainersPage() {
  const user = await requirePagePermission("content:read");
  const canWrite = hasPermission(user.role, "content:write");
  const [trainers, trainerStaff] = await Promise.all([
    prisma.trainer.findMany({
      where: { deletedAt: null },
      orderBy: [{ isFeatured: "desc" }, { fullName: "asc" }],
      include: { staff: { select: { fullName: true, email: true } }, _count: { select: { members: { where: { deletedAt: null } } } } },
    }),
    canWrite ? prisma.staff.findMany({ where: { role: "TRAINER", deletedAt: null }, select: { id: true, fullName: true, email: true }, orderBy: { fullName: "asc" } }) : [],
  ]);
  const staffOptions = trainerStaff.map((s) => ({ value: s.id, label: `${s.fullName}${s.email ? ` (${s.email})` : ""}` }));
  const fields = trainerFields(staffOptions);

  return (
    <>
      <PageHeader title="Trainers" subtitle="Public trainer profiles. Only published + active trainers appear on the website.">
        {canWrite && (
          <ResourceForm collapsedLabel="+ Add trainer" title="New trainer" endpoint="/api/trainers" fields={fields} initial={{ isActive: true }} submitLabel="Create trainer" successMessage="Trainer created" />
        )}
      </PageHeader>

      <div className="space-y-3">
        {trainers.length === 0 && <p className="card text-center text-brand-grey">No trainers yet.</p>}
        {trainers.map((t) => (
          <EditableItem
            key={t.id}
            summary={
              <div className="flex items-center gap-4">
                {t.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.photoUrl} alt="" className="h-12 w-12 rounded-full object-cover" />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/5 text-sm font-bold">{t.fullName.slice(0, 1)}</div>
                )}
                <div className="min-w-0">
                  <p className="font-medium">
                    {t.fullName}
                    {t.isVerified && <span className="badge ml-2 bg-sky-500/15 text-sky-300">Verified</span>}
                    {t.isFeatured && <span className="badge ml-2 bg-brand-orange/15 text-brand-orange">Featured</span>}
                  </p>
                  <p className="truncate text-xs text-brand-grey">
                    {[t.designation, `${t.experienceYears} yrs`, t.specializations.join(", ")].filter(Boolean).join(" · ")}
                  </p>
                  <p className="text-xs text-brand-grey">
                    {t._count.members} assigned members · login: {t.staff ? t.staff.fullName : "not linked"}
                  </p>
                </div>
              </div>
            }
            actions={
              <>
                <span className={`badge ${t.isPublished && t.isActive ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-brand-grey"}`}>
                  {t.isPublished && t.isActive ? "Live" : t.isActive ? "Hidden" : "Inactive"}
                </span>
                {canWrite && <PatchToggle endpoint={`/api/trainers/${t.id}`} body={{ isPublished: !t.isPublished }} label={t.isPublished ? "Unpublish" : "Publish"} />}
              </>
            }
          >
            {canWrite ? (
              <div className="space-y-4">
                <ResourceForm
                  endpoint={`/api/trainers/${t.id}`}
                  method="PATCH"
                  fields={fields}
                  initial={initialFrom(fields, t)}
                  submitLabel="Save changes"
                />
                <ArchiveButton endpoint={`/api/trainers/${t.id}`} confirmText={`Archive ${t.fullName}? They'll be removed from the website; member history is kept.`} />
              </div>
            ) : (
              <p className="text-sm text-brand-grey">{t.bio ?? "No bio."}</p>
            )}
          </EditableItem>
        ))}
      </div>
    </>
  );
}
