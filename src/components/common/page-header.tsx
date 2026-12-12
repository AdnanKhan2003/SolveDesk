"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "@/components/icons/animated-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "cn";

export interface BreadcrumbSegment {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  /**
   * Title can either be a standard ReactNode or an array of breadcrumb segments
   * where the title itself acts as the navigational breadcrumb:
   * e.g. [{ label: "Papers", href: "/papers" }, { label: "GATE 2024" }, { label: "Q14" }]
   */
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
        "h-14 px-3 sm:px-4 border-b border-border bg-card/70 flex items-center justify-between shrink-0 select-none gap-2",
        className
      )}
    >
      {/* Left side: Mobile Sidebar Trigger + Back button + Title / Breadcrumb + Badge */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 overflow-hidden min-w-0">
        <SidebarTrigger className="md:hidden shrink-0 -ml-1 h-8 w-8" />

        {backHref && !isBreadcrumbArray && (
          <>
            <Link href={backHref}>
              <Button
                variant="ghost"
                size="xs"
                className="gap-1 text-xs text-muted-foreground hover:text-foreground h-7 px-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">{backLabel}</span>
              </Button>
            </Link>
            <span className="text-border">|</span>
          </>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2 overflow-hidden min-w-0">
          {isBreadcrumbArray ? (
            <Breadcrumb className="overflow-hidden">
              <BreadcrumbList className="flex-nowrap overflow-hidden text-xs">
                {title.map((segment, index) => {
                  const isLast = index === title.length - 1;
                  // On mobile screens (<640px), collapse ancestors if more than 2 items
                  const isHiddenOnMobile = title.length > 2 && index < title.length - 2;

                  return (
                    <React.Fragment key={index}>
                      <BreadcrumbItem
                        className={cn(
                          "truncate max-w-[120px] sm:max-w-none",
                          isHiddenOnMobile && "hidden sm:inline-flex"
                        )}
                      >
                        {segment.href && !isLast ? (
                          <BreadcrumbLink render={<Link href={segment.href} className="truncate" />}>
                            {segment.label}
                          </BreadcrumbLink>
                        ) : (
                          <BreadcrumbPage className="truncate font-semibold text-foreground">
                            {segment.label}
                          </BreadcrumbPage>
                        )}
                      </BreadcrumbItem>
                      {!isLast && (
                        <BreadcrumbSeparator
                          className={cn(isHiddenOnMobile && "hidden sm:inline-flex")}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </BreadcrumbList>
            </Breadcrumb>
          ) : typeof title === "string" ? (
            <h2 className="text-xs font-bold text-foreground truncate max-w-[140px] xs:max-w-xs sm:max-w-sm">
              {title}
            </h2>
          ) : (
            title
          )}

          {badge && (
            <Badge variant="outline" className="text-[10px] font-mono shrink-0 hidden xs:inline-flex">
              {badge}
            </Badge>
          )}
        </div>
      </div>

      {/* Right side: Action items + Theme Toggle */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {children}
        {children && showThemeToggle && <span className="text-border hidden xs:inline">|</span>}
        {showThemeToggle && <ThemeToggle />}
      </div>
    </header>
  );
}
