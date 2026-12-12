import React from "react";
import { SolveDeskLogo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";

interface AuthSplitLayoutProps {
  children: React.ReactNode;
  headline?: string;
  tagline?: string;
}

/**
 * Responsive 50/50 split-screen layout for Login, Signup, Forgot Password, and Reset Password.
 * Desktop: Dotted brand showcase on left + clean form panel on right.
 * Mobile: Compact brand header above the centered form.
 */
export function AuthSplitLayout({
  children,
  headline = "SolveDesk.",
  tagline = "Previous year papers, formulas, and revision notes in one desk.",
}: AuthSplitLayoutProps) {
  return (
    <div className="min-h-screen w-full flex bg-background text-foreground select-none">
      {/* Left Brand Panel (Desktop lg+) */}
      <aside className="hidden lg:flex lg:w-1/2 relative flex-col justify-between p-10 border-r border-border bg-muted/30 dark:bg-card/60 overflow-hidden">
        {/* Subtle Dot Matrix Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.22] dark:opacity-[0.16]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />

        {/* Top-Left Brand Lockup */}
        <div className="relative z-10 flex items-center gap-2.5">
          <SolveDeskLogo size={26} />
          <span className="text-base font-bold tracking-tight text-foreground">
            SolveDesk
          </span>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-border bg-background/80 text-muted-foreground">
            Workspace
          </span>
        </div>

        {/* Center Editorial Headline */}
        <div className="relative z-10 max-w-md space-y-2.5">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            {headline}
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {tagline}
          </p>
        </div>

        {/* Bottom-Left Copyright */}
        <p className="relative z-10 text-xs text-muted-foreground/80">
          &copy; {new Date().getFullYear()} SolveDesk.
        </p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 relative">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-[360px] space-y-7">
          {/* Mobile-only Brand Header */}
          <div className="flex lg:hidden items-center gap-2.5">
            <SolveDeskLogo size={24} />
            <span className="text-base font-bold tracking-tight text-foreground">
              SolveDesk
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-border bg-muted/50 text-muted-foreground">
              Workspace
            </span>
          </div>

          {children}
        </div>
      </main>
    </div>
  );
}
