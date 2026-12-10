import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, parseQuery } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { resolveSlug } from "@/lib/services/content";
import { blogCreateSchema, blogListQuery } from "@/lib/validators";

export const dynamic = "force-dynamic";

/** Staff id of the signed-in admin user (BlogPost.authorId references Staff). */
async function staffIdFor(adminUserId: string) {
  const u = await prisma.adminUser.findUnique({ where: { id: adminUserId }, select: { staffId: true } });
  return u?.staffId ?? null;
}

// GET /api/blog → public: published posts (no body) · ?all=1 → admin (content:read) with filters
export const GET = handle(async (req) => {
  const all = req.nextUrl.searchParams.get("all") === "1";
  const { status, q, page, pageSize } = parseQuery(req, blogListQuery.passthrough());
  if (all) await requirePermission("content:read");
  const where: Prisma.BlogPostWhereInput = all
    ? { deletedAt: null, ...(status ? { status } : {}) }
    : { deletedAt: null, status: "PUBLISHED", publishedAt: { lte: new Date() } };
  if (q) where.OR = [{ title: { contains: q, mode: "insensitive" } }, { excerpt: { contains: q, mode: "insensitive" } }];
  const [items, total] = await Promise.all([
    prisma.blogPost.findMany({
      where,
      orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true, title: true, slug: true, category: true, excerpt: true, coverImageUrl: true, status: true,
        publishedAt: true, tags: true, updatedAt: true, author: { select: { fullName: true } },
      },
    }),
    prisma.blogPost.count({ where }),
  ]);
  return json({ items, total, page, pageSize });
});

export const POST = handle(async (req) => {
  const user = await requirePermission("content:write");
  const { slug: requested, ...data } = await parseBody(req, blogCreateSchema);
  const slug = await resolveSlug({
    requested,
    source: data.title,
    taken: async (s) => !!(await prisma.blogPost.findUnique({ where: { slug: s }, select: { id: true } })),
  });
  const publishedAt = data.status === "PUBLISHED" ? (data.publishedAt ?? new Date()) : (data.publishedAt ?? null);
  const authorId = await staffIdFor(user.id);
  const post = await prisma.$transaction(async (tx) => {
    const created = await tx.blogPost.create({ data: { ...data, slug, publishedAt, authorId } });
    await writeAudit(
      { actorId: user.id, action: "blog.create", entityType: "BlogPost", entityId: created.id, metadata: { title: created.title, slug, status: created.status }, req },
      tx,
    );
    return created;
  });
  return json(post, 201);
});
