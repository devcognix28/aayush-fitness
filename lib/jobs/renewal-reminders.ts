/**
 * Renewal reminder job logic, shared by:
 *   • scripts/renewal-reminders.ts   (CLI / server cron / GitHub Actions)
 *   • app/api/cron/renewal-reminders (Vercel Cron, CRON_SECRET protected)
 *
 *  1. Marks lapsed ACTIVE subscriptions as EXPIRED.
 *  2. Finds ACTIVE subscriptions ending in `days` days (IST calendar day) whose member has NOT
 *     already renewed, and creates one WHATSAPP Notification per subscription with a wa.me
 *     click-to-chat link for the front desk. Idempotent via Notification.dedupeKey.
 *
 * Alias-free (relative imports only) so the tsx script can import it without path mapping.
 */
import type { PrismaClient } from "@prisma/client";
import { addDays, endOfDayIST, startOfDayIST } from "../dates";
import { buildWhatsAppLink, renewalReminderMessage } from "../whatsapp";

export type RenewalJobOptions = {
  now?: Date;
  days?: number;
  dryRun?: boolean;
  gymName?: string;
  log?: (msg: string) => void;
};

export type RenewalJobResult = {
  ranAt: string;
  days: number;
  dryRun: boolean;
  expired: number;
  targetDayIST: string;
  expiringCount: number;
  dueCount: number;
  notificationsCreated: number;
};

/** IST calendar day (YYYY-MM-DD) that is `days` days after `now` — the reminder target day. */
export function reminderTargetWindow(now: Date, days: number) {
  const target = addDays(now, days);
  const windowStart = startOfDayIST(target);
  const windowEnd = endOfDayIST(target);
  const targetDayIST = new Date(windowStart.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  return { windowStart, windowEnd, targetDayIST };
}

export async function runRenewalReminders(prisma: PrismaClient, opts: RenewalJobOptions = {}): Promise<RenewalJobResult> {
  const now = opts.now ?? new Date();
  const days = opts.days ?? Number(process.env.RENEWAL_REMINDER_DAYS ?? 7);
  const dryRun = !!opts.dryRun;
  const gymName = opts.gymName ?? process.env.GYM_NAME ?? "Aayush Fitness Centre";
  const log = opts.log ?? (() => {});

  // 1. Expire lapsed subscriptions
  let expired: number;
  if (dryRun) {
    expired = await prisma.memberSubscription.count({ where: { status: "ACTIVE", endDate: { lt: now } } });
    log(`[dry] would mark ${expired} subscriptions EXPIRED`);
  } else {
    const res = await prisma.memberSubscription.updateMany({
      where: { status: "ACTIVE", endDate: { lt: now } },
      data: { status: "EXPIRED" },
    });
    expired = res.count;
    if (res.count) {
      await prisma.auditLog.create({
        data: { action: "subscription.auto_expire", entityType: "MemberSubscription", metadata: { count: res.count } },
      });
    }
    log(`✓ marked ${res.count} subscriptions EXPIRED`);
  }

  // 2. Reminders for subscriptions ending on the target IST day
  const { windowStart, windowEnd, targetDayIST } = reminderTargetWindow(now, days);
  const expiring = await prisma.memberSubscription.findMany({
    where: { status: "ACTIVE", endDate: { gte: windowStart, lte: windowEnd }, member: { deletedAt: null } },
    include: { member: true, plan: true },
  });

  // Skip members who already have a later ACTIVE subscription queued (already renewed).
  const memberIds = expiring.map((s) => s.memberId);
  const renewed = memberIds.length
    ? await prisma.memberSubscription.findMany({
        where: { memberId: { in: memberIds }, status: "ACTIVE", startDate: { gt: windowStart } },
        select: { memberId: true },
      })
    : [];
  const renewedSet = new Set(renewed.map((r) => r.memberId));
  const due = expiring.filter((s) => !renewedSet.has(s.memberId));

  const rows = due.map((s) => {
    const body = renewalReminderMessage({ firstName: s.member.firstName, planName: s.plan.name, endDate: s.endDate, gymName });
    return {
      type: "RENEWAL_REMINDER" as const,
      channel: "WHATSAPP" as const,
      status: "PENDING" as const,
      title: `Renewal due: ${s.member.firstName} ${s.member.lastName ?? ""}`.trim(),
      body,
      // Placeholder delivery: staff click this link to send from the gym WhatsApp.
      // Phase 3: send via WhatsApp Business Cloud API template and set status=SENT.
      link: buildWhatsAppLink(s.member.phone, body),
      dedupeKey: `renewal:${s.id}:${days}d`,
      scheduledFor: now,
      memberId: s.memberId,
      subscriptionId: s.id,
    };
  });

  log(`Found ${expiring.length} expiring on ${targetDayIST} (IST day), ${due.length} not yet renewed.`);
  let created = 0;
  if (dryRun) {
    rows.forEach((r) => log(`[dry] ${r.title} → ${r.link}`));
  } else if (rows.length) {
    const res = await prisma.notification.createMany({ data: rows, skipDuplicates: true });
    created = res.count;
    log(`✓ created ${res.count} renewal notifications (${rows.length - res.count} already existed)`);
  }

  return {
    ranAt: now.toISOString(),
    days,
    dryRun,
    expired,
    targetDayIST,
    expiringCount: expiring.length,
    dueCount: due.length,
    notificationsCreated: created,
  };
}
