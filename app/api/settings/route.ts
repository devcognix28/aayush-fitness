import { prisma } from "@/lib/prisma";
import { handle, json, parseBody } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAudit } from "@/lib/audit";
import { getSiteSettings } from "@/lib/settings";
import { settingsUpdateSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

// GET /api/settings — public contact info (opening hours, phone, WhatsApp, email, socials).
export const GET = handle(async () => json(await getSiteSettings()));

// PUT /api/settings — upsert any subset of keys; null/"" deletes a key.
export const PUT = handle(async (req) => {
  const user = await requirePermission("settings:manage");
  const data = (await parseBody(req, settingsUpdateSchema)) as Record<string, string | null | undefined>;
  const entries = Object.entries(data).filter((e): e is [string, string | null] => e[1] !== undefined);
  await prisma.$transaction(async (tx) => {
    for (const [key, value] of entries) {
      if (value === null) await tx.siteSetting.deleteMany({ where: { key } });
      else await tx.siteSetting.upsert({ where: { key }, create: { key, value, updatedById: user.id }, update: { value, updatedById: user.id } });
    }
    await writeAudit({ actorId: user.id, action: "settings.update", entityType: "SiteSetting", metadata: { changes: Object.fromEntries(entries) }, req }, tx);
  });
  return json(await getSiteSettings());
});
