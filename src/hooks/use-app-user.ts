"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useSession } from "@/lib/auth-client";
import { LOCAL_USER_STORAGE_KEY } from "@/lib/offline/constants";

export interface AppUser {
  id: string;
  name?: string;
  email?: string;
  role?: string;
  targetExam?: string;
  targetScore?: string;
}

function parseUser(raw: unknown): AppUser | null {
  if (typeof raw !== "object" || raw === null) return null;
  const user = raw as Record<string, unknown>;
  if (typeof user.id !== "string" || !user.id) return null;
  return {
    id: user.id,
    name: typeof user.name === "string" ? user.name : undefined,
    email: typeof user.email === "string" ? user.email : undefined,
    role: typeof user.role === "string" ? user.role : undefined,
    targetExam: typeof user.targetExam === "string" ? user.targetExam : undefined,
    targetScore: typeof user.targetScore === "string" ? user.targetScore : undefined,
  };
}

function sameUser(a: AppUser | null, b: AppUser | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.email === b.email &&
    a.role === b.role &&
    a.targetExam === b.targetExam &&
    a.targetScore === b.targetScore
  );
}

// localStorage-backed external store so every hook instance sees the same offline user snapshot.
const listeners = new Set<() => void>();
let snapshot: AppUser | null | undefined;

function readSnapshot(): AppUser | null {
  if (typeof window === "undefined") return null;
  if (snapshot !== undefined) return snapshot;
  try {
    const raw = window.localStorage.getItem(LOCAL_USER_STORAGE_KEY);
    snapshot = raw ? parseUser(JSON.parse(raw)) : null;
  } catch {
    snapshot = null;
  }
  return snapshot;
}

function emit() {
  for (const listener of listeners) listener();
}

function writeSnapshot(user: AppUser | null) {
  if (typeof window === "undefined") return;
  if (snapshot !== undefined && sameUser(snapshot, user)) return;
  snapshot = user;
  try {
    if (user) window.localStorage.setItem(LOCAL_USER_STORAGE_KEY, JSON.stringify(user));
    else window.localStorage.removeItem(LOCAL_USER_STORAGE_KEY);
  } catch {
    // storage blocked: the in-memory snapshot still works for this tab
  }
  emit();
}

function handleStorage(event: StorageEvent) {
  if (event.key !== null && event.key !== LOCAL_USER_STORAGE_KEY) return;
  snapshot = undefined;
  readSnapshot();
  emit();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0 && typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

export function clearCachedUser() {
  writeSnapshot(null);
}

/**
 * Live Better Auth session with an offline fallback snapshot.
 * Offline cold starts cannot call /api/auth/get-session, but editing notes/progress
 * still needs the signed-in user's id to scope queued mutations.
 */
export function useAppUser(): { user: AppUser | null; isPending: boolean } {
  const { data: session, isPending, error } = useSession();
  const cachedUser = useSyncExternalStore(subscribe, readSnapshot, () => null);
  const liveUser = parseUser(session?.user);

  useEffect(() => {
    if (liveUser?.id) {
      writeSnapshot(liveUser);
      return;
    }
    if (isPending) return;
    const offline = typeof navigator !== "undefined" && !navigator.onLine;
    // A failed request offline keeps the snapshot; an authoritative online "no session" clears it.
    if (!offline && !error) writeSnapshot(null);
  }, [liveUser, isPending, error]);

  const user = liveUser ?? cachedUser;
  return { user, isPending: isPending && !cachedUser };
}
