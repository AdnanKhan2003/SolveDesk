import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { AuthContext } from "@/lib/auth-session";

export async function getServerAuthContext(): Promise<AuthContext | null> {
  const sessionData = await auth.api.getSession({ headers: await headers() });
  if (!sessionData?.user) return null;
  const user = sessionData.user;
  return {
    userId: user.id,
    role: user.role === "admin" ? "admin" : "user",
    email: user.email,
    name: user.name,
    targetExam: user.targetExam ?? undefined,
    targetScore: user.targetScore ?? undefined,
  };
}
