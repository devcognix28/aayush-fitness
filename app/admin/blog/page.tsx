import { prisma } from "@/lib/prisma";
import { requirePagePermission, hasPermission } from "@/lib/rbac";
import { formatDateIST } from "@/lib/dates";
import { BLOG_FIELDS, initialFrom } from "@/lib/admin-fields";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import EditableItem from "@/components/admin/EditableItem";
import ResourceForm, { ArchiveButton, PatchToggle } from "@/components/admin/ResourceForm";

export const metadata = { title: "Blog" };

export default async function BlogAdminPage({ searchParams }: { searchParams: { status?: string } }) {
  const user = await requirePagePermission("content:read");
  const canWrite = hasPermission(user.role, "content:write");
  const status = (["DRAFT", "PUBLISHED", "ARCHIVED"] as const).find((s) => s === searchParams.status);
  const posts = await prisma.blogPost.findMany({
    where: { deletedAt: null, ...(status ? { status } : {}) },
    orderBy: [{ updatedAt: "desc" }],
    include: { author: { select: { fullName: true } } },
    take: 100,
  });

  return (
    <>
      <PageHeader title="Blog" subtitle="Markdown posts. Published posts appear at /blog and in the sitemap.">
        {canWrite && <ResourceForm collapsedLabel="+ New post" title="New post" endpoint="/api/blog" fields={BLOG_FIELDS} initial={{ status: "DRAFT" }} submitLabel="Create post" successMessage="Post created" />}
      </PageHeader>

      <form className="mb-4 flex flex-wrap gap-2">
        <select name="status" defaultValue={status ?? ""} className="input w-auto">
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <button className="btn-ghost">Filter</button>
      </form>

      <div className="space-y-3">
        {posts.length === 0 && <p className="card text-center text-brand-grey">No posts yet.</p>}
        {posts.map((p) => (
          <EditableItem
            key={p.id}
            summary={
              <div>
                <p className="font-medium">{p.title}</p>
                <p className="text-xs text-brand-grey">
                  {[p.category, `/blog/${p.slug}`, p.author?.fullName, p.publishedAt ? `published ${formatDateIST(p.publishedAt)}` : `updated ${formatDateIST(p.updatedAt)}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            }
            actions={
              <>
                <StatusBadge status={p.status} />
                {p.status === "PUBLISHED" && (
                  <a href={`/blog/${p.slug}`} target="_blank" rel="noopener noreferrer" className="btn-ghost px-3 py-1 text-xs">
                    View
                  </a>
                )}
                {canWrite && (
                  <PatchToggle endpoint={`/api/blog/${p.id}`} body={{ status: p.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" }} label={p.status === "PUBLISHED" ? "Unpublish" : "Publish"} />
                )}
              </>
            }
          >
            {canWrite && (
              <div className="space-y-4">
                <ResourceForm endpoint={`/api/blog/${p.id}`} method="PATCH" fields={BLOG_FIELDS} initial={initialFrom(BLOG_FIELDS, p)} submitLabel="Save changes" />
                <ArchiveButton endpoint={`/api/blog/${p.id}`} confirmText={`Delete "${p.title}"? It will be removed from the website.`} label="Delete" />
              </div>
            )}
          </EditableItem>
        ))}
      </div>
    </>
  );
}
