import { prisma } from "@/lib/prisma";
import { requirePagePermission, hasPermission } from "@/lib/rbac";
import { formatDateIST } from "@/lib/dates";
import { initialFrom, TESTIMONIAL_FIELDS } from "@/lib/admin-fields";
import { PageHeader } from "@/components/admin/ui";
import EditableItem from "@/components/admin/EditableItem";
import ResourceForm, { ArchiveButton, PatchToggle } from "@/components/admin/ResourceForm";

export const metadata = { title: "Testimonials" };

export default async function TestimonialsPage() {
  const user = await requirePagePermission("content:read");
  const canWrite = hasPermission(user.role, "content:write");
  const items = await prisma.testimonial.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });

  return (
    <>
      <PageHeader title="Testimonials" subtitle="A testimonial can only be published after the member's consent is recorded (DPDP Act).">
        {canWrite && <ResourceForm collapsedLabel="+ Add testimonial" title="New testimonial" endpoint="/api/testimonials" fields={TESTIMONIAL_FIELDS} submitLabel="Save testimonial" successMessage="Testimonial saved" />}
      </PageHeader>
      <div className="space-y-3">
        {items.length === 0 && <p className="card text-center text-brand-grey">No testimonials yet.</p>}
        {items.map((t) => (
          <EditableItem
            key={t.id}
            summary={
              <div>
                <p className="font-medium">
                  {t.authorName} {t.rating ? <span className="text-brand-orange">{"★".repeat(t.rating)}</span> : null}
                </p>
                <p className="line-clamp-2 text-sm text-brand-grey">“{t.content}”</p>
                <p className="mt-1 text-xs text-brand-grey">
                  {t.consentGiven ? `Consent ✓ ${formatDateIST(t.consentAt)}${t.consentSource ? ` · ${t.consentSource}` : ""}` : "No consent recorded"}
                </p>
              </div>
            }
            actions={
              <>
                <span className={`badge ${t.isPublished ? "bg-emerald-500/15 text-emerald-300" : t.consentGiven ? "bg-white/10 text-brand-grey" : "bg-amber-500/15 text-amber-300"}`}>
                  {t.isPublished ? "Published" : t.consentGiven ? "Ready" : "Needs consent"}
                </span>
                {canWrite && t.consentGiven && <PatchToggle endpoint={`/api/testimonials/${t.id}`} body={{ isPublished: !t.isPublished }} label={t.isPublished ? "Unpublish" : "Publish"} />}
              </>
            }
          >
            {canWrite && (
              <div className="space-y-4">
                <ResourceForm endpoint={`/api/testimonials/${t.id}`} method="PATCH" fields={TESTIMONIAL_FIELDS} initial={initialFrom(TESTIMONIAL_FIELDS, t)} submitLabel="Save changes" />
                <ArchiveButton endpoint={`/api/testimonials/${t.id}`} confirmText="Archive this testimonial? It will be removed from the website." />
              </div>
            )}
          </EditableItem>
        ))}
      </div>
    </>
  );
}
