"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { AlertTriangle } from "@/components/icons/animated-icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/**
 * Guards against losing unsaved drafts on:
 * 1. Browser tab close / refresh (`beforeunload`)
 * 2. In-app Next.js `<Link>` / anchor navigation
 * 3. Custom in-page transitions via `confirmAction(cb)`
 */
export function useUnsavedChangesGuard(hasUnsavedChanges: boolean) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const bypassRef = useRef(false);

  // 1. Browser close / reload warning
  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // 2. In-app <Link> / anchor navigation interception
  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const handleClick = (e: MouseEvent) => {
      if (bypassRef.current) return;
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        anchor.target === "_blank" ||
        anchor.hasAttribute("download")
      ) {
        return;
      }

      // Only intercept internal navigations to a different path
      try {
        const url = new URL(href, window.location.origin);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === pathname && url.search === window.location.search) {
          return;
        }

        e.preventDefault();
        e.stopPropagation();
        const nextUrl = `${url.pathname}${url.search}${url.hash}`;
        setPendingAction(() => () => router.push(nextUrl));
      } catch {
        // Ignore malformed URLs
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [hasUnsavedChanges, pathname, router]);

  const confirmAction = (action: () => void) => {
    if (!hasUnsavedChanges) {
      action();
      return;
    }
    setPendingAction(() => action);
  };

  const handleConfirmLeave = () => {
    const action = pendingAction;
    setPendingAction(null);
    if (action) {
      bypassRef.current = true;
      action();
      setTimeout(() => {
        bypassRef.current = false;
      }, 200);
    }
  };

  const guardDialog = (
    <Dialog
      open={pendingAction !== null}
      onOpenChange={(open) => {
        if (!open) setPendingAction(null);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            <span>Discard unsaved draft?</span>
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            You have unsaved changes. If you leave now, your draft will be lost.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPendingAction(null)}
            className="text-xs cursor-pointer"
          >
            Keep Editing
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleConfirmLeave}
            className="text-xs cursor-pointer"
          >
            Discard &amp; Leave
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return { confirmAction, guardDialog };
}
