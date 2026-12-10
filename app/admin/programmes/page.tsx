import { prisma } from "@/lib/prisma";
import { requirePagePermission, hasPermission } from "@/lib/rbac";
import { initialFrom, PROGRAMME_FIELDS } from "@/lib/admin-fields";
import { PageHeader } from "@/components/admin/ui";
import EditableItem from "@/components/admin/EditableItem";
import ResourceForm, { ArchiveButton, PatchToggle } from "@/components/admin/ResourceForm";

export const metadata = { title: "Programmes" };

export default async function ProgrammesPage() {
  const user = await requirePagePermission("content:read");
  const canWrite = hasPermission(user.role, "content:write");
  const programmes = await prisma.fitnessProgramme.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { title: "asc" }] });

  return (
    <>
      <PageHeader title="Fitness programmes" subtitle="Programmes shown on the website (strength, fat loss, cardio…).">
        {canWrite && <ResourceForm collapsedLabel="+ Add programme" title="New programme" endpoint="/api/programmes" fields={PROGRAMME_FIELDS} submitLabel="Create programme" successMessage="Programme created" />}
      </PageHeader>
      <div className="space-y-3">
        {programmes.length === 0 && <p className="card text-center text-brand-grey">No programmes yet.</p>}
        {programmes.map((p) => (
          <EditableItem
            key={p.id}
            summary={
              <div>
                <p className="font-medium">{p.title}</p>
                <p className="text-xs text-brand-grey">
                  {[p.level, p.durationWeeks ? `${p.durationWeeks} weeks` : null, `/${p.slug}`, `order ${p.sortOrder}`].filter(Boolean).join(" · ")}
                </p>
                {p.summary && <p className="mt-1 text-sm text-brand-grey">{p.summary}</p>}
              </div>
            }
            actions={
              <>
                <span className={`badge ${p.isPublished ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-brand-grey"}`}>{p.isPublished ? "Published" : "Draft"}</span>
                {canWrite && <PatchToggle endpoint={`/api/programmes/${p.id}`} body={{ isPublished: !p.isPublished }} label={p.isPublished ? "Unpublish" : "Publish"} />}
              </>
            }
          >
            {canWrite && (
              <div className="space-y-4">
                <ResourceForm endpoint={`/api/programmes/${p.id}`} method="PATCH" fields={PROGRAMME_FIELDS} initial={initialFrom(PROGRAMME_FIELDS, p)} submitLabel="Save changes" />
                <ArchiveButton endpoint={`/api/programmes/${p.id}`} confirmText={`Archive "${p.title}"?`} />
              </div>
            )}
          </EditableItem>
        ))}
      </div>
    </>
  );
}
