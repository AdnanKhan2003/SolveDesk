"use client";

import React, { useState } from "react";
import { LogOut, Loader2 } from "@/components/icons/animated-icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth-client";

/**
 * Hook providing a confirmation dialog before signing out.
 * Reused across Sidebar, Profile, and Settings logout buttons.
 */
export function useSignOutConfirm() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const performSignOut = async () => {
    try {
      setIsSigningOut(true);
      await signOut({
        fetchOptions: {
          onSuccess: () => {
            window.location.replace("/login");
          },
        },
      });
      window.location.replace("/login");
    } catch (err) {
      console.error("Sign out error:", err);
      window.location.replace("/login");
    } finally {
      setIsSigningOut(false);
    }
  };

  const signOutDialog = (
    <Dialog
      open={confirmOpen}
      onOpenChange={(open) => {
        if (!isSigningOut) setConfirmOpen(open);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <LogOut className="w-4 h-4 text-destructive shrink-0" />
            <span>Sign out of SolveDesk?</span>
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            You will be signed out of your current session and returned to the
            login screen.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSigningOut}
            onClick={() => setConfirmOpen(false)}
            className="text-xs cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isSigningOut}
            onClick={performSignOut}
            className="text-xs gap-1.5 cursor-pointer"
          >
            {isSigningOut ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LogOut className="w-3.5 h-3.5" />
            )}
            <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return {
    requestSignOut: () => setConfirmOpen(true),
    isSigningOut,
    signOutDialog,
  };
}
