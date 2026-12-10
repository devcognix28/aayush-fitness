import { prisma } from "@/lib/prisma";
import { handle, json, parseBody } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { galleryCreateSchema, GalleryCategoryEnum } from "@/lib/validators";

export const dynamic = "force-dynamic";

// GET /api/gallery?category=Equipment → public: published only · ?all=1 → admin (content:read)
export const GET = handle(async (req) => {
  const all = req.nextUrl.searchParams.get("all") === "1";
  if (all) await requirePermission("content:read");
  const cat = GalleryCategoryEnum.safeParse(req.nextUrl.searchParams.get("category"));
  const items = await prisma.galleryItem.findMany({
    where: { deletedAt: null, ...(all ? {} : { isPublished: true }), ...(cat.success ? { category: cat.data } : {}) },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  return json({ items });
});

export const POST = handle(async (req) => {
  const user = await requirePermission("content:write");
  const data = await parseBody(req, galleryCreateSchema);
  const item = await prisma.$transaction(async (tx) => {
    const created = await tx.galleryItem.create({ data });
    await writeAudit(
      { actorId: user.id, action: "gallery.create", entityType: "GalleryItem", entityId: created.id, metadata: { category: created.category, imageUrl: created.imageUrl }, req },
      tx,
    );
    return created;
  });
  return json(item, 201);
});
