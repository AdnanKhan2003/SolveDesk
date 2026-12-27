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
  BreadcrumbEllipsis,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
        "h-14 px-3 sm:px-4 border-b border-border bg-card/70 flex items-center justify-between shrink-0 select-none gap-2",
        className
      )}
    >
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
            (() => {
              const hiddenEnd = title.length - 3;
              const hasOverflow = title.length > 4;
              const hiddenSegments = hasOverflow ? title.slice(1, hiddenEnd) : [];
              const visibleSegments = hasOverflow
                ? [...title.slice(0, 1), ...title.slice(hiddenEnd)]
                : title;

              return (
                <Breadcrumb className="min-w-0">
                  <BreadcrumbList className="flex-nowrap min-w-0 overflow-hidden text-xs">
                    {visibleSegments.map((segment, visibleIndex) => {
                      const segmentIndex = hasOverflow && visibleIndex > 0
                        ? hiddenEnd + visibleIndex - 1
                        : visibleIndex;
                      const isLast = segmentIndex === title.length - 1;

                      return (
                        <React.Fragment key={segmentIndex}>
                          {hasOverflow && visibleIndex === 1 && (
                            <>
                              <BreadcrumbSeparator />
                              <BreadcrumbItem className="shrink-0">
                                <DropdownMenu>
                                  <DropdownMenuTrigger
                                    render={
                                      <button
                                        type="button"
                                        aria-label="Show earlier breadcrumb levels"
                                        className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                      />
                                    }
                                  >
                                    <BreadcrumbEllipsis />
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="start" className="w-64">
                                    {hiddenSegments.map((hiddenSegment, hiddenIndex) => (
                                      <DropdownMenuItem
                                        key={hiddenSegment.href ?? `${hiddenSegment.label}-${hiddenIndex}`}
                                        render={
                                          hiddenSegment.href
                                            ? <Link href={hiddenSegment.href} />
                                            : undefined
                                        }
                                        className="cursor-pointer truncate"
                                      >
                                        {hiddenSegment.label}
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </BreadcrumbItem>
                            </>
                          )}
                          {visibleIndex > 0 && <BreadcrumbSeparator />}
                          <BreadcrumbItem className="min-w-0 max-w-[96px] shrink sm:max-w-[150px]">
                            {isLast ? (
                              <BreadcrumbPage className="block truncate font-semibold text-foreground">
                                {segment.label}
                              </BreadcrumbPage>
                            ) : segment.href ? (
                              <BreadcrumbLink
                                title={segment.label}
                                render={<Link href={segment.href} className="block truncate" />}
                              >
                                {segment.label}
                              </BreadcrumbLink>
                            ) : (
                              <span title={segment.label} className="block truncate font-medium">
                                {segment.label}
                              </span>
                            )}
                          </BreadcrumbItem>
                        </React.Fragment>
                      );
                    })}
                  </BreadcrumbList>
                </Breadcrumb>
              );
            })()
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

      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {children}
        {children && showThemeToggle && <span className="text-border hidden xs:inline">|</span>}
        {showThemeToggle && <ThemeToggle />}
      </div>
    </header>
  );
}
