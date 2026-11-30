import { apiError } from "@/lib/api-response";
import { TOO_MANY_REQUESTS } from "@/constants/http";
import { rateLimitRepository } from "@/repositories/rate-limit.repository";

/**
 * Postgres-backed fixed-window rate limiting.
 *
 * - Keyed on the authenticated user ID, never on client-supplied headers
 *   (x-forwarded-for is trivially spoofable without a trusted proxy in front).
 * - Each route declares its own bucket, so limits are independent per endpoint.
 * - Counters live in the database, so they hold across instances, serverless
 *   invocations and deploys.
 */
export interface RateLimitRule {
  /** Unique per endpoint, e.g. "notes:POST" */
  bucket: string;
  /** Max requests per window */
  limit: number;
  /** Window length; defaults to 60 seconds */
  windowSeconds?: number;
}

const DEFAULT_WINDOW_SECONDS = 60;

/**
 * Records one request for `subject` against `rule`.
 * Returns a 429 response when the limit is exceeded, otherwise null.
 */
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

/**
 * Standard 429 response with a Retry-After header (seconds).
 */
export function rateLimitExceededResponse(retryAfterSeconds: number): Response {
  const res = apiError("Too many requests. Please slow down.", {
    status: TOO_MANY_REQUESTS,
    errors: [{ field: "rateLimit", message: "Rate limit exceeded" }],
  });
  res.headers.set("Retry-After", String(retryAfterSeconds));
  return res;
}
