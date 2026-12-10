import { prisma } from "@/lib/prisma";
import { handle, json, parseBody } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { assertMemberInScope } from "@/lib/services/scope";
import { progressCreateSchema } from "@/lib/validators";

type Ctx = { params: { id: string } };
export const dynamic = "force-dynamic";

// GET /api/members/:id/progress — oldest → newest (chart order). Trainers: own members only.
export const GET = handle<Ctx>(async (_req, { params }) => {
  const user = await requirePermission("progress:read");
  await assertMemberInScope(user, params.id);
  const items = await prisma.memberProgress.findMany({
    where: { memberId: params.id },
    orderBy: { recordedAt: "asc" },
    take: 500,
  });
  return json({ items });
});

export const POST = handle<Ctx>(async (req, { params }) => {
  const user = await requirePermission("progress:write");
  await assertMemberInScope(user, params.id);
  const data = await parseBody(req, progressCreateSchema);
  const entry = await prisma.$transaction(async (tx) => {
    const created = await tx.memberProgress.create({
      data: { ...data, recordedAt: data.recordedAt ?? new Date(), memberId: params.id, recordedById: user.id },
    });
    // Body measurements are personal data — log only which fields were recorded.
    await writeAudit(
      {
        actorId: user.id,
        action: "progress.create",
        entityType: "MemberProgress",
        entityId: created.id,
        metadata: { memberId: params.id, fields: Object.keys(data).filter((k) => (data as Record<string, unknown>)[k] != null) },
        req,
      },
      tx,
    );
    return created;
  });
  return json(entry, 201);
});
