import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

export interface AuthContext {
  userId: string;
  role: "admin" | "user";
  email: string;
  name: string;
  targetExam?: string;
  targetScore?: string;
}

/**
 * Extracts and verifies the authenticated user from request headers
 */
export async function getAuthSession(
  request: NextRequest
): Promise<AuthContext | null> {
  try {
    const sessionData = await auth.api.getSession({
      headers: request.headers,
    });

    if (!sessionData?.user) {
      return null;
    }

    const u = sessionData.user as Record<string, any>;
    return {
      userId: u.id,
      role: (u.role as "admin" | "user") || "user",
      email: u.email,
      name: u.name,
      targetExam: u.targetExam || undefined,
      targetScore: u.targetScore || undefined,
    };
  } catch (err) {
    console.error("[AuthSession] Error resolving session:", err);
    return null;
  }
}
