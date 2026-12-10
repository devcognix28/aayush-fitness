/* eslint-disable no-console */
/**
 * Renewal reminder job (CLI). Logic lives in lib/jobs/renewal-reminders.ts and is shared with the
 * Vercel Cron route app/api/cron/renewal-reminders.
 *
 * Run daily (e.g. 09:00 IST):
 *   npm run jobs:renewals            # live
 *   npm run jobs:renewals -- --dry   # preview only
 */
import { PrismaClient } from "@prisma/client";
import { runRenewalReminders } from "../lib/jobs/renewal-reminders";

const prisma = new PrismaClient();
const DRY_RUN = process.argv.includes("--dry") || process.argv.includes("--dry-run");

async function main() {
  const now = new Date();
  const days = Number(process.env.RENEWAL_REMINDER_DAYS ?? 7);
  console.log(`Renewal reminders — ${now.toISOString()} — ${days} days ahead${DRY_RUN ? " (DRY RUN)" : ""}`);
  const result = await runRenewalReminders(prisma, { now, days, dryRun: DRY_RUN, log: (m) => console.log(m) });
  console.log(JSON.stringify(result));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
