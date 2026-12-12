"use client";

import React from "react";
import { QuestionStatus } from "@/lib/validations/question";
import { CheckCircle2, HelpCircle, Clock, Circle } from "@/components/icons/animated-icons";
import { cn } from "cn";

interface StatusBadgeProps {
  status: QuestionStatus;
  label?: string;
  onClick?: () => void;
  showIcon?: boolean;
  size?: "xs" | "sm" | "default";
  className?: string;
}

export const statusConfig: Record<
  QuestionStatus,
  {
    label: string;
    dotColor: string;
    bgColor: string;
    textColor: string;
    borderColor: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  solved: {
    label: "Solved",
    dotColor: "bg-emerald-500",
    bgColor: "bg-emerald-500/10",
    textColor: "text-emerald-500",
    borderColor: "border-emerald-500/30",
    icon: CheckCircle2,
  },
  doubt: {
    label: "Doubt",
    dotColor: "bg-rose-500",
    bgColor: "bg-rose-500/10",
    textColor: "text-rose-500",
    borderColor: "border-rose-500/30",
    icon: HelpCircle,
  },
  revision: {
    label: "Revise",
    dotColor: "bg-amber-500",
    bgColor: "bg-amber-500/10",
    textColor: "text-amber-500",
    borderColor: "border-amber-500/30",
    icon: Clock,
  },
  unattempted: {
    label: "Unattempted",
    dotColor: "bg-muted-foreground/60",
    bgColor: "bg-muted/40",
    textColor: "text-muted-foreground",
    borderColor: "border-border",
    icon: Circle,
  },
};

function StatusBadgeComponent({
  status,
  label,
  onClick,
  showIcon = true,
  size = "default",
  className,
}: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.unattempted;
  const Icon = config.icon;
  const displayLabel = label ?? config.label;

  const sizeClasses = {
    xs: "text-[10px] px-1.5 py-0.5 gap-1",
    sm: "text-[11px] px-2 py-0.5 gap-1.5",
    default: "text-xs px-2.5 py-1 gap-1.5",
  }[size];

  const content = (
    <>
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", config.dotColor)} />
      {showIcon && <Icon className="w-3 h-3 shrink-0" />}
      <span className="font-medium">{displayLabel}</span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "inline-flex items-center rounded-md border font-medium transition-all hover:scale-105 active:scale-95 cursor-pointer select-none",
          config.bgColor,
          config.textColor,
          config.borderColor,
          sizeClasses,
          className
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border font-medium select-none",
        config.bgColor,
        config.textColor,
        config.borderColor,
        sizeClasses,
        className
      )}
    >
      {content}
    </span>
  );
}

export const StatusBadge = React.memo(StatusBadgeComponent);
