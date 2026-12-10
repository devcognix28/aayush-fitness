import { prisma } from "@/lib/prisma";
import { SETTING_KEYS, type SettingKey } from "@/lib/constants";

export type SiteSettings = Partial<Record<SettingKey, string>>;

const KNOWN = new Set<string>(SETTING_KEYS.map((s) => s.key));

/** All site settings as a plain object. Safe to call from public pages (returns {} if the DB is down). */
export async function getSiteSettings(): Promise<SiteSettings> {
  const rows = await prisma.siteSetting.findMany().catch(() => []);
  const out: SiteSettings = {};
  for (const r of rows) if (KNOWN.has(r.key)) out[r.key as SettingKey] = r.value;
  return out;
}
