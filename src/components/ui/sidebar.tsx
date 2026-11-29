"use client";

import * as React from "react";
import { PanelLeft } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

const SIDEBAR_STORAGE_KEY = "solvedesk_sidebar_state";
const SIDEBAR_KEYBOARD_SHORTCUT = "b";

type SidebarContextProps = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean | ((value: boolean) => boolean)) => void;
  toggleSidebar: () => void;
};

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

export function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }
  return context;
}

interface SidebarProviderProps {
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function SidebarProvider({
  defaultOpen = true,
  children,
  className,
}: SidebarProviderProps) {
  const [open, setOpenState] = React.useState<boolean>(defaultOpen);
  const [mounted, setMounted] = React.useState(false);

  // Restore state from localStorage after mount
  React.useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved !== null) {
        setOpenState(saved === "true");
      }
    } catch {
      // Ignore localStorage read errors
    }
  }, []);

  const setOpen = React.useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      setOpenState((prev) => {
        const next = typeof value === "function" ? value(prev) : value;
        try {
          localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
        } catch {
          // Ignore localStorage write errors
        }
        return next;
      });
    },
    []
  );

  const toggleSidebar = React.useCallback(() => {
    setOpen((prev) => !prev);
  }, [setOpen]);

  // Keyboard shortcut: Ctrl+B or Cmd+B
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === SIDEBAR_KEYBOARD_SHORTCUT &&
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey
      ) {
        event.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  const state = open ? "expanded" : "collapsed";

  return (
    <SidebarContext.Provider
      value={{
        state,
        open,
        setOpen,
        toggleSidebar,
      }}
    >
      <div
        data-sidebar-state={state}
        className={cn(
          "group/sidebar-wrapper flex h-screen w-screen overflow-hidden font-sans",
          className
        )}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

export function SidebarTrigger({
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { toggleSidebar, open } = useSidebar();

  return (
    <Button
      variant="ghost"
      size="icon-xs"
      onClick={toggleSidebar}
      className={cn(
        "text-muted-foreground hover:text-foreground h-7 w-7 rounded-md shrink-0",
        className
      )}
      title={open ? "Collapse sidebar (Ctrl+B)" : "Expand sidebar (Ctrl+B)"}
      {...props}
    >
      <PanelLeft className="w-3.5 h-3.5" />
      <span className="sr-only">Toggle Sidebar</span>
    </Button>
  );
}
