"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  GraduationCap,
  User,
  Settings,
  LogOut,
  LogIn,
  Loader2,
  Search,
  PanelLeft,
} from "lucide-react";
import { SolveDeskLogo } from "@/components/brand/logo";
import { useSidebar, SidebarTrigger } from "@/components/ui/sidebar";
import { useSession, signOut } from "@/lib/auth-client";
import { UserAvatar } from "@/components/common/user-avatar";
import {
  GlobalSearchModal,
  openGlobalSearch,
} from "@/components/common/global-search-modal";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { open, setOpen, toggleSidebar } = useSidebar();
  const { data: session } = useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);

  // Auto-close drawer on route changes on mobile screens
  React.useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setOpen(false);
    }
  }, [pathname, setOpen]);

  const handleNavClick = () => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setOpen(false);
    }
  };

  const handleSignOut = async () => {
    try {
      setIsSigningOut(true);
      await signOut({
        fetchOptions: {
          onSuccess: () => {
            // Hard replace to purge client-side session store, cache, and force clean proxy check
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.replace("/login");
          },
        },
      });
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.replace("/login");
    } catch (err) {
      console.error("Sign out error:", err);
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.replace("/login");
    } finally {
      setIsSigningOut(false);
    }
  };

  if (
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password"
  ) {
    return null;
  }

  const isAuthenticated = !!session?.user;
  const userAny = session?.user as Record<string, unknown> | undefined;
  const userName = session?.user?.name || "Adnan";
  const role = (userAny?.role as string) || "user";
  const isAdmin = role === "admin";
  const targetExam = (userAny?.targetExam as string) || "GATE 2025 Aspirant";
  const userSubtitle = targetExam;

  const navItems = [
    {
      label: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      label: "Courses & Exams",
      href: "/courses",
      icon: GraduationCap,
    },
    {
      label: "Profile",
      href: "/profile",
      icon: User,
    },
  ];

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden animate-in fade-in duration-200"
          onClick={() => setOpen(false)}
          aria-label="Close navigation overlay"
        />
      )}

      <aside
        className={cn(
          "border-r border-border bg-card md:bg-card/60 flex flex-col justify-between shrink-0 select-none h-screen overflow-hidden transition-[width,transform] duration-200 ease-out z-50",
          // Mobile Drawer vs Desktop Collapsible Sidebar
          "fixed inset-y-0 left-0 shadow-2xl md:shadow-none md:static",
          open
            ? "translate-x-0 w-64 md:translate-x-0 md:w-64"
            : "-translate-x-full md:translate-x-0 md:w-[68px]"
        )}
      >
        {/* Brand Header */}
        <div className="min-w-0">
          <div
            className={cn(
              "h-14 border-b border-border bg-card/70 flex items-center shrink-0 overflow-hidden whitespace-nowrap",
              open ? "px-3.5 justify-between" : "px-0 justify-center"
            )}
          >
            {open ? (
              <>
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shadow-sm shrink-0">
                    <SolveDeskLogo size={18} />
                  </div>
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-xs font-bold tracking-tight text-foreground truncate">
                      SolveDesk
                    </span>
                    <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-muted text-muted-foreground border border-border shrink-0">
                      v1.0
                    </span>
                  </div>
                </div>
                <SidebarTrigger />
              </>
            ) : (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={toggleSidebar}
                      className="group/logo text-primary hover:bg-primary/10 rounded-md h-8 w-8 cursor-pointer flex items-center justify-center"
                      aria-label="Expand sidebar"
                    />
                  }
                >
                  <SolveDeskLogo
                    size={20}
                    className="group-hover/logo:hidden"
                  />
                  <PanelLeft className="w-4 h-4 hidden group-hover/logo:block text-foreground" />
                </TooltipTrigger>
                <TooltipContent side="right">
                  Expand Sidebar (Ctrl+B)
                </TooltipContent>
              </Tooltip>
            )}
          </div>

          {/* Quick Search Trigger */}
          <div className={cn("px-2 pt-2", !open && "px-2")}>
            {open ? (
              <button
                type="button"
                onClick={() => {
                  handleNavClick();
                  openGlobalSearch();
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg border border-border bg-muted/30 hover:bg-muted/60 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer whitespace-nowrap overflow-hidden"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Quick Search...</span>
                </span>
                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-background border border-border shrink-0">
                  Ctrl+K
                </kbd>
              </button>
            ) : (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      onClick={openGlobalSearch}
                      className="flex items-center justify-center p-2.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors w-full cursor-pointer"
                    />
                  }
                >
                  <Search className="w-4 h-4 shrink-0" />
                </TooltipTrigger>
                <TooltipContent side="right" className="font-medium text-xs">
                  Quick Search (Ctrl+K)
                </TooltipContent>
              </Tooltip>
            )}
          </div>

          {/* Navigation Links */}
          <nav className={cn("p-2 space-y-1.5", !open && "px-2")}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href === "/courses" &&
                  (pathname.startsWith("/courses") ||
                    pathname.startsWith("/subjects") ||
                    pathname.startsWith("/papers")));

              if (!open) {
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger
                      render={
                        <Link
                          href={item.href}
                          onClick={handleNavClick}
                          className={cn(
                            "flex items-center justify-center p-2.5 rounded-lg text-xs font-medium transition-colors w-full cursor-pointer",
                            isActive
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                          )}
                        />
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                    </TooltipTrigger>
                    <TooltipContent side="right" className="font-medium text-xs">
                      {item.label}
                    </TooltipContent>
                  </Tooltip>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={handleNavClick}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap overflow-hidden",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

      {/* User / Bottom info with Better Auth */}
      <div
        className={cn(
          "border-t border-border/80 bg-muted/20 overflow-hidden",
          open ? "p-3" : "p-2"
        )}
      >
        {open ? (
          <div className="flex items-center justify-between gap-2 whitespace-nowrap min-w-0">
            <div className="flex items-center gap-2 overflow-hidden">
              <UserAvatar name={userName} email={session?.user?.email || userName} size="sm" />
              <div className="truncate">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="text-xs font-semibold text-foreground truncate">
                    {userName}
                  </span>
                  {isAdmin && (
                    <span className="px-1 py-0.5 bg-amber-500/20 text-amber-600 dark:text-amber-400 font-mono text-[9px] rounded font-bold uppercase shrink-0">
                      ADMIN
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-muted-foreground truncate" title={userSubtitle}>
                  {userSubtitle}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isAuthenticated ? (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                  className="text-muted-foreground hover:text-destructive h-7 w-7 rounded-md cursor-pointer"
                  title={isSigningOut ? "Signing out..." : "Sign Out"}
                >
                  {isSigningOut ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogOut className="w-3.5 h-3.5" />
                  )}
                </Button>
              ) : (
                <Link
                  href="/login"
                  className="text-muted-foreground hover:text-primary p-1.5 rounded-md hover:bg-muted transition-colors cursor-pointer"
                  title="Sign In"
                >
                  <LogIn className="w-3.5 h-3.5" />
                </Link>
              )}
              <Link
                href="/settings"
                onClick={handleNavClick}
                className={cn(
                  "p-1.5 rounded-md transition-colors cursor-pointer",
                  pathname === "/settings"
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
                title="Settings"
              >
                <Settings className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href={isAuthenticated ? "/profile" : "/login"}
                    onClick={handleNavClick}
                    className="hover:scale-105 transition-transform cursor-pointer"
                  />
                }
              >
                <UserAvatar name={userName} email={userSubtitle} size="md" />
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                {userName} ({userSubtitle})
              </TooltipContent>
            </Tooltip>
            {isAuthenticated && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="text-muted-foreground hover:text-destructive p-1.5 rounded-md hover:bg-muted transition-colors cursor-pointer"
                    />
                  }
                >
                  {isSigningOut ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogOut className="w-3.5 h-3.5" />
                  )}
                </TooltipTrigger>
                <TooltipContent side="right" className="text-xs">
                  {isSigningOut ? "Signing out..." : "Sign Out"}
                </TooltipContent>
              </Tooltip>
            )}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href="/settings"
                    onClick={handleNavClick}
                    className={cn(
                      "p-1.5 rounded-md transition-colors cursor-pointer",
                      pathname === "/settings"
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    )}
                  />
                }
              >
                <Settings className="w-3.5 h-3.5" />
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                Settings
              </TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>
    </aside>
    <GlobalSearchModal />
  </>
  );
}
