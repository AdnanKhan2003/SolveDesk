import React from "react";
import { cn } from "@/lib/utils";

interface UserAvatarProps {
  name?: string | null;
  email?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

export function UserAvatar({
  name,
  email,
  size = "sm",
  className,
}: UserAvatarProps) {
  const displayName = name || email || "User";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "SD";

  const sizeStyles = {
    xs: "w-6 h-6 text-[10px]",
    sm: "w-7 h-7 text-[10px]",
    md: "w-8 h-8 text-xs",
    lg: "w-10 h-10 text-sm",
  }[size];

  return (
    <div
      className={cn(
        "rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-primary font-bold shrink-0 select-none shadow-xs",
        sizeStyles,
        className
      )}
      title={displayName}
    >
      {initials}
    </div>
  );
}
