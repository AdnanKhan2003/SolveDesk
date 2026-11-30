import { type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { apiError } from "@/lib/api-response";
import { UNAUTHORIZED } from "@/constants/http";
import type { RouteContext } from "@/lib/with-error-handling";
import { enforceRateLimit, type RateLimitRule } from "@/lib/rate-limit";

export interface AuthContext {
  userId: string;
  role: "admin" | "user";
  email: string;
  name: string;
  targetExam?: string;
  targetScore?: string;
}

export async function getAuthSession(
  request: NextRequest
): Promise<AuthContext | null> {
  const sessionData = await auth.api.getSession({ headers: request.headers });
  if (!sessionData?.user) return null;

  const u = sessionData.user;
  return {
    userId: u.id,
    role: u.role === "admin" ? "admin" : "user",
    email: u.email,
    name: u.name,
    targetExam: u.targetExam ?? undefined,
    targetScore: u.targetScore ?? undefined,
  };
}

type AuthedHandler<T> = (
  req: NextRequest,
  context: RouteContext<T> & { auth: AuthContext }
) => Promise<Response> | Response;

interface WithAuthOptions {
  rateLimit?: RateLimitRule;
}

export function withAuth<T = Record<string, string | string[]>>(
  handler: AuthedHandler<T>,
  options: WithAuthOptions = {}
) {
  return async (req: NextRequest, context: RouteContext<T>): Promise<Response> => {
    const authContext = await getAuthSession(req);
    if (!authContext) {
      return apiError("Unauthorized: Please log in to access this resource", {
        status: UNAUTHORIZED,
        errors: [{ field: "auth", message: "Valid user session is required" }],
      });
    }

    if (options.rateLimit) {
      const limited = await enforceRateLimit(options.rateLimit, authContext.userId);
      if (limited) return limited;
    }

    return handler(req, { ...context, auth: authContext });
  };
}
