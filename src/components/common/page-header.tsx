"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";

export interface BreadcrumbSegment {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: React.ReactNode | BreadcrumbSegment[];
  badge?: string;
  backHref?: string;
  backLabel?: string;
  children?: React.ReactNode;
  showThemeToggle?: boolean;
  className?: string;
}

export function PageHeader({
  title,
  badge,
  backHref,
  backLabel = "Back",
  children,
  showThemeToggle = true,
  className,
}: PageHeaderProps) {
  const isBreadcrumbArray = Array.isArray(title);

  return (
    <header
      className={cn(
        "h-14 px-4 border-b border-border bg-card/70 flex items-center justify-between shrink-0 select-none",
        className
      )}
    >
      <div className="flex items-center gap-2.5 overflow-hidden">
        {backHref && !isBreadcrumbArray && (
          <>
            <Link href={backHref}>
              <Button
                variant="ghost"
                size="xs"
                className="gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{backLabel}</span>
              </Button>
            </Link>
            <span className="text-border">|</span>
          </>
        )}

        <div className="flex items-center gap-2 overflow-hidden">
          {isBreadcrumbArray ? (
            <Breadcrumb>
              <BreadcrumbList>
                {title.map((segment, index) => {
                  const isLast = index === title.length - 1;
                  return (
                    <React.Fragment key={index}>
                      <BreadcrumbItem>
                        {segment.href && !isLast ? (
                          <BreadcrumbLink render={<Link href={segment.href} />}>
                            {segment.label}
                          </BreadcrumbLink>
                        ) : (
                          <BreadcrumbPage>{segment.label}</BreadcrumbPage>
                        )}
                      </BreadcrumbItem>
                      {!isLast && <BreadcrumbSeparator />}
                    </React.Fragment>
                  );
                })}
              </BreadcrumbList>
            </Breadcrumb>
          ) : typeof title === "string" ? (
            <h2 className="text-xs font-bold text-foreground truncate max-w-sm">
              {title}
            </h2>
          ) : (
            title
          )}

          {badge && (
            <Badge variant="outline" className="text-[10px] font-mono shrink-0">
              {badge}
            </Badge>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {children}
        {children && showThemeToggle && <span className="text-border">|</span>}
        {showThemeToggle && <ThemeToggle />}
      </div>
    </header>
  );
}
