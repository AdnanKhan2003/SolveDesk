"use client";

import { useEffect } from "react";

/**
 * Sets the browser tab title as `<title> | SolveDesk`.
 */
export function usePageTitle(title?: string | null) {
  useEffect(() => {
    if (!title) return;
    document.title = `${title} | SolveDesk`;
  }, [title]);
}
