import { slugify } from "@/lib/constants";
import { ApiError } from "@/lib/api";

/**
 * Pick a free slug: the requested one (409 if taken), or one derived from `source`
 * with -2, -3… appended until unique.
 */
export async function resolveSlug(opts: {
  requested?: string;
  source: string;
  taken: (slug: string) => Promise<boolean>;
}): Promise<string> {
  if (opts.requested) {
    if (await opts.taken(opts.requested)) throw new ApiError(409, "That slug is already in use", { fieldErrors: { slug: ["Already in use"] } });
    return opts.requested;
  }
  const base = slugify(opts.source) || "item";
  for (let i = 1; i < 50; i++) {
    const candidate = i === 1 ? base : `${base}-${i}`;
    if (!(await opts.taken(candidate))) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Keys of `data` whose value differs from `before` (for audit metadata — never log values of long text). */
export function changedKeys(before: Record<string, unknown>, data: Record<string, unknown>): string[] {
  return Object.keys(data).filter((k) => data[k] !== undefined && JSON.stringify(before[k]) !== JSON.stringify(data[k]));
}
