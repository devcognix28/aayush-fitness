import { prisma } from "@/lib/prisma";
import { handle, json, parseBody, ApiError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { changedKeys } from "@/lib/services/content";
import { testimonialUpdateSchema, CONSENT_REQUIRED_MESSAGE } from "@/lib/validators";

type Ctx = { params: { id: string } };
export const dynamic = "force-dynamic";

async function getLive(id: string) {
  const t = await prisma.testimonial.findFirst({ where: { id, deletedAt: null } });
  if (!t) throw new ApiError(404, "Testimonial not found");
  return t;
}

export const GET = handle<Ctx>(async (_req, { params }) => {
  await requirePermission("content:read");
  return json(await getLive(params.id));
});

export const PATCH = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("content:write");
  const data = await parseBody(req, testimonialUpdateSchema);
  const before = await getLive(params.id);

  const consent = data.consentGiven ?? before.consentGiven;
  // Withdrawing consent always unpublishes; publishing requires consent on the merged record.
  const isPublished = consent ? (data.isPublished ?? before.isPublished) : false;
  if (data.isPublished && !consent) throw new ApiError(422, CONSENT_REQUIRED_MESSAGE, { fieldErrors: { isPublished: [CONSENT_REQUIRED_MESSAGE] } });
  const consentAt = consent ? (before.consentGiven ? before.consentAt : new Date()) : null;

  const item = await prisma.$transaction(async (tx) => {
    const updated = await tx.testimonial.update({ where: { id: params.id }, data: { ...data, isPublished, consentAt } });
    await writeAudit(
      {
        actorId: user.id,
        action: data.consentGiven === false && before.consentGiven ? "testimonial.consent_withdrawn" : "testimonial.update",
        entityType: "Testimonial",
        entityId: params.id,
        metadata: { changed: changedKeys(before, { ...data, isPublished }), consentGiven: consent, isPublished },
        req,
      },
      tx,
    );
    return updated;
  });
  return json(item);
});

export const DELETE = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("content:write");
  await getLive(params.id);
  await prisma.$transaction(async (tx) => {
    await tx.testimonial.update({ where: { id: params.id }, data: { deletedAt: new Date(), isPublished: false } });
    await writeAudit({ actorId: user.id, action: "testimonial.delete", entityType: "Testimonial", entityId: params.id, req }, tx);
  });
  return json({ ok: true });
});
