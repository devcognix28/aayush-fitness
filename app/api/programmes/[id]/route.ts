import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, ApiError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { changedKeys, resolveSlug } from "@/lib/services/content";
import { programmeUpdateSchema } from "@/lib/validators";

type Ctx = { params: { id: string } };
export const dynamic = "force-dynamic";

async function getLive(id: string) {
  const p = await prisma.fitnessProgramme.findFirst({ where: { id, deletedAt: null } });
  if (!p) throw new ApiError(404, "Programme not found");
  return p;
}

export const GET = handle<Ctx>(async (_req, { params }) => {
  await requirePermission("content:read");
  return json(await getLive(params.id));
});

export const PATCH = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("content:write");
  const { slug: requested, ...data } = await parseBody(req, programmeUpdateSchema);
  const before = await getLive(params.id);
  const slug =
    requested && requested !== before.slug
      ? await resolveSlug({ requested, source: before.title, taken: async (s) => !!(await prisma.fitnessProgramme.findUnique({ where: { slug: s }, select: { id: true } })) })
      : undefined;
  const programme = await prisma.$transaction(async (tx) => {
    const updated = await tx.fitnessProgramme.update({ where: { id: params.id }, data: { ...data, ...(slug ? { slug } : {}) } });
    await writeAudit(
      { actorId: user.id, action: "programme.update", entityType: "FitnessProgramme", entityId: params.id, metadata: { changed: changedKeys(before, { ...data, slug }) }, req },
      tx,
    );
    return updated;
  });
  return json(programme);
});

export const DELETE = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("content:write");
  await getLive(params.id);
  await prisma.$transaction(async (tx) => {
    await tx.fitnessProgramme.update({ where: { id: params.id }, data: { deletedAt: new Date(), isPublished: false } });
    await writeAudit({ actorId: user.id, action: "programme.delete", entityType: "FitnessProgramme", entityId: params.id, req }, tx);
  });
  return json({ ok: true });
});
