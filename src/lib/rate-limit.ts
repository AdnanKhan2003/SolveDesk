import { apiError } from "@/lib/api-response";
import { TOO_MANY_REQUESTS } from "@/constants/http";
import { rateLimitRepository } from "@/repositories/rate-limit.repository";

export interface RateLimitRule {
  bucket: string;
  limit: number;
  windowSeconds?: number;
}

const DEFAULT_WINDOW_SECONDS = 60;

// Keyed by user ID, not IP: x-forwarded-for is client-controlled.
export async function enforceRateLimit(
  rule: RateLimitRule,
  subject: string
): Promise<Response | null> {
  const windowSeconds = rule.windowSeconds ?? DEFAULT_WINDOW_SECONDS;
  const { count, windowStart } = await rateLimitRepository.hit(
    `${rule.bucket}:${subject}`,
    windowSeconds
  );

  if (count <= rule.limit) return null;

  const resetAtMs = windowStart.getTime() + windowSeconds * 1000;
  const retryAfter = Math.max(1, Math.ceil((resetAtMs - Date.now()) / 1000));
  return rateLimitExceededResponse(retryAfter);
}

export function rateLimitExceededResponse(retryAfterSeconds: number): Response {
  const res = apiError("Too many requests. Please slow down.", {
    status: TOO_MANY_REQUESTS,
    errors: [{ field: "rateLimit", message: "Rate limit exceeded" }],
  });
  res.headers.set("Retry-After", String(retryAfterSeconds));
  return res;
}
