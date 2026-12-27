"use client";

import * as React from "react";
import { Moon, Sun } from "@/components/icons/animated-icons";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

const noopSubscribe = () => () => {};

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { setTheme, resolvedTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <Button
        variant="ghost"
        size="xs"
        className={`h-8 w-8 p-0 text-muted-foreground ${className}`}
      >
        <Sun className="w-4 h-4 opacity-50" />
      </Button>
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="xs"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={`h-8 w-8 p-0 text-muted-foreground hover:text-foreground transition-colors ${className}`}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-400 hover:text-amber-300 transition-transform" />
      ) : (
        <Moon className="w-4 h-4 text-slate-700 hover:text-slate-900 transition-transform" />
      )}
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}
