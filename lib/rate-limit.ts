// Rate limiter with two backends behind one tiny async interface:
//  • Upstash Redis (shared across all serverless instances) when UPSTASH_REDIS_REST_URL and
//    UPSTASH_REDIS_REST_TOKEN are set — use this in production on Vercel.
//  • In-memory fixed window (per instance) otherwise — fine for local dev / a single server.
// If Redis is configured but unreachable we fail OPEN to the in-memory limiter (logged), so an
// Upstash outage never locks staff out of login.

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export type RateLimitResult = { ok: boolean; remaining: number; retryAfterSec: number };

// ───────────── in-memory fallback ─────────────

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function memoryRateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    sweep(now);
    return { ok: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  bucket.count += 1;
  const ok = bucket.count <= limit;
  return {
    ok,
    remaining: Math.max(0, limit - bucket.count),
    retryAfterSec: ok ? 0 : Math.ceil((bucket.resetAt - now) / 1000),
  };
}

let lastSweep = 0;
function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  buckets.forEach((b, k) => {
    if (b.resetAt <= now) buckets.delete(k);
  });
}

/** Test helper. */
export function _resetMemoryRateLimit() {
  buckets.clear();
  lastSweep = 0;
}

// ───────────── Upstash Redis ─────────────

export function isUpstashConfigured(): boolean {
  return !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

let redis: Redis | null = null;
const limiters = new Map<string, Ratelimit>();

function getLimiter(limit: number, windowMs: number): Ratelimit {
  const id = `${limit}:${windowMs}`;
  let limiter = limiters.get(id);
  if (!limiter) {
    redis ??= new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(limit, `${windowMs} ms`),
      prefix: process.env.UPSTASH_RATELIMIT_PREFIX ?? "afc:rl",
      analytics: false,
    });
    limiters.set(id, limiter);
  }
  return limiter;
}

// ───────────── public API ─────────────

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  if (!isUpstashConfigured()) return memoryRateLimit(key, limit, windowMs);
  try {
    const res = await getLimiter(limit, windowMs).limit(key);
    return {
      ok: res.success,
      remaining: Math.max(0, res.remaining),
      retryAfterSec: res.success ? 0 : Math.max(1, Math.ceil((res.reset - Date.now()) / 1000)),
    };
  } catch (err) {
    console.error("[rate-limit] Upstash unavailable, falling back to in-memory limiter", err);
    return memoryRateLimit(key, limit, windowMs);
  }
}

export const LIMITS = {
  publicForm: { limit: 5, windowMs: 10 * 60 * 1000 }, // 5 submissions / 10 min / IP
  login: { limit: 10, windowMs: 15 * 60 * 1000 }, // 10 attempts / 15 min / email
  passwordResetIp: { limit: 5, windowMs: 60 * 60 * 1000 }, // 5 reset requests / hour / IP
  passwordResetEmail: { limit: 3, windowMs: 60 * 60 * 1000 }, // 3 reset emails / hour / account
  passwordChange: { limit: 5, windowMs: 15 * 60 * 1000 }, // 5 attempts / 15 min / user
} as const;
