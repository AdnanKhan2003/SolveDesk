"use client";

import { useCallback, useSyncExternalStore } from "react";

const TIMER_STORAGE_KEY = "solvedesk:defaultTimerMins";
const MOBILE_TAB_STORAGE_KEY = "solvedesk:defaultMobileTab";
const PREFERENCE_CHANGE_EVENT = "solvedesk:workspace-preference-change";

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(PREFERENCE_CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(PREFERENCE_CHANGE_EVENT, listener);
  };
}

function notifyPreferenceChange() {
  window.dispatchEvent(new Event(PREFERENCE_CHANGE_EVENT));
}

function readTimerMinutes(): number {
  if (typeof window === "undefined") return 60;
  try {
    const saved = window.localStorage.getItem(TIMER_STORAGE_KEY);
    if (saved) {
      const parsed = Number(saved);
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    }
  } catch {
    // Ignore storage access issues
  }
  return 60;
}

function readMobileTab(): "pdf" | "notes" {
  if (typeof window === "undefined") return "pdf";
  try {
    const saved = window.localStorage.getItem(MOBILE_TAB_STORAGE_KEY);
    if (saved === "pdf" || saved === "notes") return saved;
  } catch {
    // Ignore storage access issues
  }
  return "pdf";
}

export function useDefaultTimerMinutes() {
  const minutes = useSyncExternalStore(subscribe, readTimerMinutes, () => 60);
  const setMinutes = useCallback((value: number) => {
    try {
      window.localStorage.setItem(TIMER_STORAGE_KEY, String(value));
    } catch {
      // Ignore storage access issues
    }
    notifyPreferenceChange();
  }, []);
  return [minutes, setMinutes] as const;
}

export function useDefaultMobileTab() {
  const tab = useSyncExternalStore(subscribe, readMobileTab, () => "pdf");
  const setTab = useCallback((value: "pdf" | "notes") => {
    try {
      window.localStorage.setItem(MOBILE_TAB_STORAGE_KEY, value);
    } catch {
      // Ignore storage access issues
    }
    notifyPreferenceChange();
  }, []);
  return [tab, setTab] as const;
}
