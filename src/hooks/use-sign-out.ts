import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { signOut } from "@/lib/auth-client";
import { clearCachedUser } from "@/hooks/use-app-user";
import { clearUserOfflineCaches } from "@/lib/offline/cache-cleanup";

export function useSignOut() {
  const queryClient = useQueryClient();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setIsSigningOut(true);
    setError(null);
    const result = await signOut().catch((err: unknown) => ({
      error: { message: err instanceof Error ? err.message : "Sign out failed" },
    }));

    if (result?.error) {
      setError(result.error.message || "Sign out failed");
      setIsSigningOut(false);
      return;
    }
    // Drop cached pages/queries for this user but keep queued mutations for the next sign-in.
    queryClient.clear();
    await clearUserOfflineCaches();
    clearCachedUser();
    // full reload so no cached user data survives in memory
    window.location.replace("/login");
  };

  return { signOut: run, isSigningOut, error };
}
