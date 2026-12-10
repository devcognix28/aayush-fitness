import { prisma } from "@/lib/prisma";
import { handle, json, parseBody } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { resolveSlug } from "@/lib/services/content";
import { trainerCreateSchema } from "@/lib/validators";
import { assertTrainerStaffLink } from "@/lib/services/trainers";

export const dynamic = "force-dynamic";

// GET /api/trainers            → public: published, active trainers for the website
// GET /api/trainers?all=1      → admin (content:read): everything not deleted
export const GET = handle(async (req) => {
  const all = req.nextUrl.searchParams.get("all") === "1";
  if (all) await requirePermission("content:read");
  const items = await prisma.trainer.findMany({
    where: all ? { deletedAt: null } : { deletedAt: null, isActive: true, isPublished: true },
    orderBy: [{ isFeatured: "desc" }, { experienceYears: "desc" }, { fullName: "asc" }],
    ...(all
      ? {}
      : {
          select: {
            id: true, fullName: true, slug: true, designation: true, photoUrl: true, qualifications: true,
            certifications: true, specializations: true, languages: true, experienceYears: true, bio: true,
            philosophy: true, isVerified: true, isFeatured: true,
          },
        }),
  });
  return json({ items });
});

export const POST = handle(async (req) => {
  const user = await requirePermission("content:write");
  const { slug: requested, ...data } = await parseBody(req, trainerCreateSchema);
  await assertTrainerStaffLink(data.staffId);
  const slug = await resolveSlug({
    requested,
    source: data.fullName,
    taken: async (s) => !!(await prisma.trainer.findUnique({ where: { slug: s }, select: { id: true } })),
  });
  const trainer = await prisma.$transaction(async (tx) => {
    const created = await tx.trainer.create({ data: { ...data, slug } });
    await writeAudit(
      { actorId: user.id, action: "trainer.create", entityType: "Trainer", entityId: created.id, metadata: { fullName: created.fullName, slug, isPublished: created.isPublished }, req },
      tx,
    );
    return created;
  });
  return json(trainer, 201);
});
