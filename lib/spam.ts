import { ApiError, getClientIp, hashIp } from "@/lib/api";
import { rateLimit, LIMITS } from "@/lib/rate-limit";

const MIN_FILL_MS = 3000; // humans take > 3s to fill a form

/**
 * Public-form protection: IP rate limit (429), honeypot + time-trap.
 * Returns `{ spam: true }` for bot-looking submissions so the caller can respond
 * with a fake 200 (don't teach bots what tripped them).
 */
export async function guardPublicForm(
  req: Request,
  body: { website?: string; formStartedAt?: number },
  bucket: string,
): Promise<{ spam: boolean; ipHash: string; userAgent: string | null }> {
  const ip = getClientIp(req);
  const rl = await rateLimit(`${bucket}:${ip}`, LIMITS.publicForm.limit, LIMITS.publicForm.windowMs);
  if (!rl.ok) throw new ApiError(429, `Too many submissions. Please try again in ${Math.ceil(rl.retryAfterSec / 60)} min.`);

  const honeypotFilled = !!body.website && body.website.trim().length > 0;
  const tooFast = typeof body.formStartedAt === "number" && Date.now() - body.formStartedAt < MIN_FILL_MS;
  return {
    spam: honeypotFilled || tooFast,
    ipHash: hashIp(ip),
    userAgent: req.headers.get("user-agent")?.slice(0, 255) ?? null,
  };
}
