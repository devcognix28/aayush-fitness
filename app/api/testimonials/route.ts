import { prisma } from "@/lib/prisma";
import { handle, json, parseBody } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { testimonialCreateSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

// GET /api/testimonials → public: published AND consented only · ?all=1 → admin (content:read)
export const GET = handle(async (req) => {
  const all = req.nextUrl.searchParams.get("all") === "1";
  if (all) await requirePermission("content:read");
  const items = await prisma.testimonial.findMany({
    where: all ? { deletedAt: null } : { deletedAt: null, isPublished: true, consentGiven: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    ...(all ? {} : { select: { id: true, authorName: true, content: true, rating: true, photoUrl: true } }),
  });
  return json({ items });
});

export const POST = handle(async (req) => {
  const user = await requirePermission("content:write");
  const data = await parseBody(req, testimonialCreateSchema);
  const item = await prisma.$transaction(async (tx) => {
    const created = await tx.testimonial.create({ data: { ...data, consentAt: data.consentGiven ? new Date() : null } });
    await writeAudit(
      {
        actorId: user.id,
        action: "testimonial.create",
        entityType: "Testimonial",
        entityId: created.id,
        metadata: { consentGiven: created.consentGiven, consentSource: created.consentSource, isPublished: created.isPublished },
        req,
      },
      tx,
    );
    return created;
  });
  return json(item, 201);
});
