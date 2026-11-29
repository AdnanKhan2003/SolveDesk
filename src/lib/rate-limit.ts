import { apiError } from "@/lib/api-response";
import { TOO_MANY_REQUESTS } from "@/constants/http";

/**
 * In-Memory Token Bucket / Sliding Window Rate Limiter
 * Suitable for Next.js API route protection and edge execution.
 */

interface RateLimitConfig {
  interval: number; // in milliseconds (e.g. 60000 for 1 minute)
  uniqueTokenPerInterval: number; // max users to track per interval
}

interface RateLimitTracker {
  count: number;
  resetTime: number;
}

export function rateLimit(options: RateLimitConfig) {
  const tokenCache = new Map<string, RateLimitTracker>();

  return {
    check: async (
      token: string,
      limit: number
    ): Promise<{
      success: boolean;
      limit: number;
      remaining: number;
      reset: number;
    }> => {
      const now = Date.now();
      const tracker = tokenCache.get(token);

      // Clean up stale entries if cache gets too large
      if (tokenCache.size > options.uniqueTokenPerInterval) {
        for (const [key, val] of tokenCache.entries()) {
          if (val.resetTime < now) {
            tokenCache.delete(key);
          }
        }
      }

      if (!tracker || tracker.resetTime < now) {
        // Reset or initialize window
        const resetTime = now + options.interval;
        tokenCache.set(token, { count: 1, resetTime });
        return {
          success: true,
          limit,
          remaining: limit - 1,
          reset: Math.ceil(resetTime / 1000),
        };
      }

      // Existing window
      if (tracker.count >= limit) {
        return {
          success: false,
          limit,
          remaining: 0,
          reset: Math.ceil(tracker.resetTime / 1000),
        };
      }

      tracker.count += 1;
      return {
        success: true,
        limit,
        remaining: limit - tracker.count,
        reset: Math.ceil(tracker.resetTime / 1000),
      };
    },
  };
}

/**
 * Standardized rate limit error response with uniform message, status, and Retry-After header.
 */
export function rateLimitExceededResponse(resetTimestamp?: number): Response {
  const retryAfter = resetTimestamp
    ? Math.max(1, resetTimestamp - Math.floor(Date.now() / 1000))
    : 60;

  const res = apiError("Too many requests. Please slow down.", {
    status: TOO_MANY_REQUESTS,
    errors: [{ field: "rateLimit", message: "Rate limit exceeded" }],
  });

  res.headers.set("Retry-After", String(retryAfter));
  return res;
}

// Global default limiter: 60 requests per minute per IP
export const apiLimiter = rateLimit({
  interval: 60 * 1000,
  uniqueTokenPerInterval: 500,
});
