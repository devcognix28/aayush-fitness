import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, ApiError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { changedKeys } from "@/lib/services/content";
import { galleryUpdateSchema } from "@/lib/validators";

type Ctx = { params: { id: string } };
export const dynamic = "force-dynamic";

async function getLive(id: string) {
  const g = await prisma.galleryItem.findFirst({ where: { id, deletedAt: null } });
  if (!g) throw new ApiError(404, "Gallery item not found");
  return g;
}

export const GET = handle<Ctx>(async (_req, { params }) => {
  await requirePermission("content:read");
  return json(await getLive(params.id));
});

export const PATCH = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("content:write");
  const data = await parseBody(req, galleryUpdateSchema);
  const before = await getLive(params.id);
  const item = await prisma.$transaction(async (tx) => {
    const updated = await tx.galleryItem.update({ where: { id: params.id }, data });
    await writeAudit({ actorId: user.id, action: "gallery.update", entityType: "GalleryItem", entityId: params.id, metadata: { changed: changedKeys(before, data) }, req }, tx);
    return updated;
  });
  return json(item);
});

export const DELETE = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("content:write");
  await getLive(params.id);
  await prisma.$transaction(async (tx) => {
    await tx.galleryItem.update({ where: { id: params.id }, data: { deletedAt: new Date(), isPublished: false } });
    await writeAudit({ actorId: user.id, action: "gallery.delete", entityType: "GalleryItem", entityId: params.id, req }, tx);
  });
  return json({ ok: true });
});
