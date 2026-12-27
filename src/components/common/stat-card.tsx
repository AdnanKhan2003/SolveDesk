import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  variant?: "default" | "success" | "warning" | "danger" | "primary";
  className?: string;
}

function StatCardComponent({
  title,
  value,
  subtitle,
  icon: Icon,
  variant = "default",
  className,
}: StatCardProps) {
  const variantStyles = {
    default: {
      iconBg: "bg-muted text-foreground border-border",
      textColor: "text-foreground",
    },
    success: {
      iconBg: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
      textColor: "text-emerald-500",
    },
    warning: {
      iconBg: "bg-amber-500/10 text-amber-500 border-amber-500/20",
      textColor: "text-amber-500",
    },
    danger: {
      iconBg: "bg-rose-500/10 text-rose-500 border-rose-500/20",
      textColor: "text-rose-500",
    },
    primary: {
      iconBg: "bg-primary/10 text-primary border-primary/20",
      textColor: "text-primary",
    },
  }[variant];

  return (
    <Card className={cn("bg-card shadow-sm border-border select-none", className)}>
      <CardContent className="p-4 flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <div className="flex items-baseline gap-2">
            <h3 className={cn("text-2xl font-bold tracking-tight", variantStyles.textColor)}>
              {value}
            </h3>
            {subtitle && (
              <span className="text-[11px] text-muted-foreground font-mono">
                {subtitle}
              </span>
            )}
          </div>
        </div>

        <div
          className={cn(
            "w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 shadow-sm",
            variantStyles.iconBg
          )}
        >
          <Icon className="w-5 h-5" />
        </div>
      </CardContent>
    </Card>
  );
}

export const StatCard = React.memo(StatCardComponent);
