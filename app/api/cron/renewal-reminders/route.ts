import { timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { handle, json, ApiError } from "@/lib/api";
import { runRenewalReminders } from "@/lib/jobs/renewal-reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically when CRON_SECRET is set
 * in the project env. Other schedulers may send `x-cron-secret: $CRON_SECRET` instead.
 */
function assertCronSecret(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) throw new ApiError(503, "CRON_SECRET is not configured");
  const auth = req.headers.get("authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const header = req.headers.get("x-cron-secret") ?? "";
  if (!(bearer && safeEqual(bearer, secret)) && !(header && safeEqual(header, secret))) {
    throw new ApiError(401, "Unauthorized");
  }
}

async function run(req: Request) {
  assertCronSecret(req);
  const dryRun = new URL(req.url).searchParams.get("dry") === "1";
  const result = await runRenewalReminders(prisma, { dryRun, log: (m) => console.info(`[cron:renewals] ${m}`) });
  return json({ ok: true, ...result });
}

// GET is what Vercel Cron calls; POST for manual triggers from other schedulers.
export const GET = handle(async (req) => run(req), { csrf: false });
export const POST = handle(async (req) => run(req), { csrf: false });
