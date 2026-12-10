import { prisma } from "@/lib/prisma";
import { handle, json, parseBody } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { resolveSlug } from "@/lib/services/content";
import { programmeCreateSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

// GET /api/programmes → public: published only · ?all=1 → admin (content:read)
export const GET = handle(async (req) => {
  const all = req.nextUrl.searchParams.get("all") === "1";
  if (all) await requirePermission("content:read");
  const items = await prisma.fitnessProgramme.findMany({
    where: all ? { deletedAt: null } : { deletedAt: null, isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
  });
  return json({ items });
});

export const POST = handle(async (req) => {
  const user = await requirePermission("content:write");
  const { slug: requested, ...data } = await parseBody(req, programmeCreateSchema);
  const slug = await resolveSlug({
    requested,
    source: data.title,
    taken: async (s) => !!(await prisma.fitnessProgramme.findUnique({ where: { slug: s }, select: { id: true } })),
  });
  const programme = await prisma.$transaction(async (tx) => {
    const created = await tx.fitnessProgramme.create({ data: { ...data, slug } });
    await writeAudit(
      { actorId: user.id, action: "programme.create", entityType: "FitnessProgramme", entityId: created.id, metadata: { title: created.title, slug, isPublished: created.isPublished }, req },
      tx,
    );
    return created;
  });
  return json(programme, 201);
});
