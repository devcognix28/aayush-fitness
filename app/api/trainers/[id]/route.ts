import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, ApiError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { changedKeys, resolveSlug } from "@/lib/services/content";
import { trainerUpdateSchema } from "@/lib/validators";
import { assertTrainerStaffLink } from "@/lib/services/trainers";

type Ctx = { params: { id: string } };
export const dynamic = "force-dynamic";

async function getLive(id: string) {
  const t = await prisma.trainer.findFirst({ where: { id, deletedAt: null } });
  if (!t) throw new ApiError(404, "Trainer not found");
  return t;
}

export const GET = handle<Ctx>(async (_req, { params }) => {
  await requirePermission("content:read");
  return json(await getLive(params.id));
});

export const PATCH = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("content:write");
  const { slug: requested, ...data } = await parseBody(req, trainerUpdateSchema);
  const before = await getLive(params.id);
  if (data.staffId !== undefined) await assertTrainerStaffLink(data.staffId, before.id);
  const slug =
    requested && requested !== before.slug
      ? await resolveSlug({ requested, source: before.fullName, taken: async (s) => !!(await prisma.trainer.findUnique({ where: { slug: s }, select: { id: true } })) })
      : undefined;
  const trainer = await prisma.$transaction(async (tx) => {
    const updated = await tx.trainer.update({ where: { id: params.id }, data: { ...data, ...(slug ? { slug } : {}) } });
    await writeAudit(
      { actorId: user.id, action: "trainer.update", entityType: "Trainer", entityId: params.id, metadata: { changed: changedKeys(before, { ...data, slug }) }, req },
      tx,
    );
    return updated;
  });
  return json(trainer);
});

// Soft delete: hides from the website; members/workouts keep their history.
export const DELETE = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("content:write");
  await getLive(params.id);
  await prisma.$transaction(async (tx) => {
    await tx.trainer.update({ where: { id: params.id }, data: { deletedAt: new Date(), isActive: false, isPublished: false, staffId: null } });
    await writeAudit({ actorId: user.id, action: "trainer.delete", entityType: "Trainer", entityId: params.id, req }, tx);
  });
  return json({ ok: true });
});
