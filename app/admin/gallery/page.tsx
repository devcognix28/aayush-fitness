import { prisma } from "@/lib/prisma";
import { requirePagePermission, hasPermission } from "@/lib/rbac";
import { GALLERY_CATEGORIES } from "@/lib/constants";
import { GALLERY_FIELDS, initialFrom } from "@/lib/admin-fields";
import { PageHeader } from "@/components/admin/ui";
import EditableItem from "@/components/admin/EditableItem";
import ResourceForm, { ArchiveButton, PatchToggle } from "@/components/admin/ResourceForm";

export const metadata = { title: "Gallery" };

export default async function GalleryPage({ searchParams }: { searchParams: { category?: string } }) {
  const user = await requirePagePermission("content:read");
  const canWrite = hasPermission(user.role, "content:write");
  const category = GALLERY_CATEGORIES.find((c) => c === searchParams.category);
  const items = await prisma.galleryItem.findMany({
    where: { deletedAt: null, ...(category ? { category } : {}) },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <>
      <PageHeader title="Gallery" subtitle="Images are stored as URLs (object storage / CDN). Alt text is required for accessibility.">
        {canWrite && <ResourceForm collapsedLabel="+ Add image" title="New gallery image" endpoint="/api/gallery" fields={GALLERY_FIELDS} initial={{ isPublished: true }} submitLabel="Add image" successMessage="Image added" />}
      </PageHeader>

      <form className="mb-4 flex flex-wrap gap-2">
        <select name="category" defaultValue={category ?? ""} className="input w-auto">
          <option value="">All categories</option>
          {GALLERY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button className="btn-ghost">Filter</button>
      </form>

      <div className="grid gap-3 lg:grid-cols-2">
        {items.length === 0 && <p className="card text-center text-brand-grey lg:col-span-2">No images yet.</p>}
        {items.map((g) => (
          <EditableItem
            key={g.id}
            summary={
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.imageUrl} alt={g.altText} className="h-16 w-24 rounded-lg object-cover" />
                <div className="min-w-0">
                  <p className="truncate font-medium">{g.title ?? g.altText}</p>
                  <p className="text-xs text-brand-grey">{g.category ?? "Uncategorised"} · order {g.sortOrder}</p>
                </div>
              </div>
            }
            actions={canWrite ? <PatchToggle endpoint={`/api/gallery/${g.id}`} body={{ isPublished: !g.isPublished }} label={g.isPublished ? "Hide" : "Show"} /> : undefined}
          >
            {canWrite && (
              <div className="space-y-4">
                <ResourceForm endpoint={`/api/gallery/${g.id}`} method="PATCH" fields={GALLERY_FIELDS} initial={initialFrom(GALLERY_FIELDS, g)} submitLabel="Save changes" />
                <ArchiveButton endpoint={`/api/gallery/${g.id}`} confirmText="Remove this image from the gallery?" label="Remove" />
              </div>
            )}
          </EditableItem>
        ))}
      </div>
    </>
  );
}
