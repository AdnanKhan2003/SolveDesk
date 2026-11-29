import React, { useId } from "react";
import { cn } from "@/lib/utils";

interface SolveDeskLogoProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  className?: string;
}

/**
 * Official SolveDesk Ribbon Leaf Logo Mark
 * Metaphor: Two overlapping, organic paper folds (Question Leaf & Solution Leaf)
 * connected via a dimensional translucent facet.
 */
export function SolveDeskLogo({
  size = 24,
  className,
  ...props
}: SolveDeskLogoProps) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9-_]/g, "");
  const warmGradId = `sd-warm-${id}`;
  const coolGradId = `sd-cool-${id}`;

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 select-none", className)}
      role="img"
      aria-label="SolveDesk Logo"
      {...props}
    >
      <defs>
        <linearGradient
          id={warmGradId}
          x1="20"
          y1="15"
          x2="80"
          y2="85"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="60%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient
          id={coolGradId}
          x1="80"
          y1="15"
          x2="20"
          y2="85"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
      </defs>

      {/* Top Leaf Loop (Amber/Coral) */}
      <path
        d="M32 38C26 28 34 16 48 16H66C76 16 84 24 82 34C80 44 70 52 58 54L40 48L32 38Z"
        fill={`url(#${warmGradId})`}
      />

      {/* Bottom Fold Connecting Leaf (Purple/Violet) */}
      <path
        d="M68 62C74 72 66 84 52 84H34C24 84 16 76 18 66C20 56 30 48 42 46L60 52L68 62Z"
        fill={`url(#${coolGradId})`}
      />

      {/* Central Intersecting Translucent Facet */}
      <path
        d="M40 48L60 52L48 58L32 54L40 48Z"
        fill="#FFFFFF"
        opacity="0.32"
      />
    </svg>
  );
}

interface SolveDeskBrandProps {
  className?: string;
  iconSize?: number;
  showVersion?: boolean;
}

export function SolveDeskBrand({
  className,
  iconSize = 22,
  showVersion = true,
}: SolveDeskBrandProps) {
  return (
    <div className={cn("flex items-center gap-2.5 overflow-hidden", className)}>
      <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shadow-sm shrink-0">
        <SolveDeskLogo size={iconSize} />
      </div>
      <div className="flex items-center gap-1.5 truncate">
        <span className="text-xs font-bold tracking-tight text-foreground truncate">
          SolveDesk
        </span>
        {showVersion && (
          <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-muted text-muted-foreground border border-border shrink-0">
            v1.0
          </span>
        )}
      </div>
    </div>
  );
}
