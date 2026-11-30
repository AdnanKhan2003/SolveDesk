import { useState } from "react";
import { signOut } from "@/lib/auth-client";

export function useSignOut() {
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
    // full reload so no cached user data survives in memory
    window.location.replace("/login");
  };

  return { signOut: run, isSigningOut, error };
}
