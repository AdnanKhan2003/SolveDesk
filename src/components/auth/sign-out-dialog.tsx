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
import { useSignOut } from "@/hooks/use-sign-out";

// asks before signing out; useSignOut keeps the user here and shows the error if sign-out fails
export function useSignOutConfirm() {
  const [open, setOpen] = useState(false);
  const { signOut, isSigningOut, error } = useSignOut();

  const signOutDialog = (
    <Dialog open={open} onOpenChange={(next) => !isSigningOut && setOpen(next)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <LogOut className="w-4 h-4 text-destructive shrink-0" />
            <span>Sign out of SolveDesk?</span>
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            You will be signed out of this session and returned to the login screen.
          </DialogDescription>
        </DialogHeader>
        {error && <p className="text-xs text-destructive">{error}</p>}
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSigningOut}
            onClick={() => setOpen(false)}
            className="text-xs cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isSigningOut}
            onClick={signOut}
            className="text-xs gap-1.5 cursor-pointer"
          >
            {isSigningOut ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
            <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return { requestSignOut: () => setOpen(true), isSigningOut, signOutDialog };
}
