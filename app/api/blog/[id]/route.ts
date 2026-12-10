import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, ApiError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { changedKeys, resolveSlug } from "@/lib/services/content";
import { blogUpdateSchema } from "@/lib/validators";

type Ctx = { params: { id: string } };
export const dynamic = "force-dynamic";

async function getLive(id: string) {
  const p = await prisma.blogPost.findFirst({ where: { id, deletedAt: null } });
  if (!p) throw new ApiError(404, "Post not found");
  return p;
}

export const GET = handle<Ctx>(async (_req, { params }) => {
  await requirePermission("content:read");
  return json(await getLive(params.id));
});

export const PATCH = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("content:write");
  const { slug: requested, ...data } = await parseBody(req, blogUpdateSchema);
  const before = await getLive(params.id);
  const slug =
    requested && requested !== before.slug
      ? await resolveSlug({ requested, source: before.title, taken: async (s) => !!(await prisma.blogPost.findUnique({ where: { slug: s }, select: { id: true } })) })
      : undefined;

  // First publish stamps publishedAt (unless one was given).
  const status = data.status ?? before.status;
  let publishedAt = data.publishedAt === undefined ? before.publishedAt : data.publishedAt;
  if (status === "PUBLISHED" && !publishedAt) publishedAt = new Date();

  const post = await prisma.$transaction(async (tx) => {
    const updated = await tx.blogPost.update({ where: { id: params.id }, data: { ...data, publishedAt, ...(slug ? { slug } : {}) } });
    await writeAudit(
      {
        actorId: user.id,
        action: status !== before.status ? `blog.status_${status.toLowerCase()}` : "blog.update",
        entityType: "BlogPost",
        entityId: params.id,
        metadata: { changed: changedKeys(before, { ...data, slug }), status },
        req,
      },
      tx,
    );
    return updated;
  });
  return json(post);
});

export const DELETE = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("content:write");
  await getLive(params.id);
  await prisma.$transaction(async (tx) => {
    await tx.blogPost.update({ where: { id: params.id }, data: { deletedAt: new Date(), status: "ARCHIVED" } });
    await writeAudit({ actorId: user.id, action: "blog.delete", entityType: "BlogPost", entityId: params.id, req }, tx);
  });
  return json({ ok: true });
});
