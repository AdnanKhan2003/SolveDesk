"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useQueryClient } from "@tanstack/react-query";
import {
  Sun,
  Moon,
  Monitor,
  Timer,
  Sliders,
  Shield,
  KeyRound,
  User,
  LogOut,
  Trash2,
  CheckCircle2,
  Keyboard,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { SettingsSkeleton } from "@/components/common/skeletons";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useSession, signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const TIMER_PRESETS = [15, 30, 45, 60, 90, 180] as const;

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const queryClient = useQueryClient();
  const { data: session, isPending } = useSession();

  const [mounted, setMounted] = useState(false);
  const [defaultTimerMins, setDefaultTimerMins] = useState<number>(60);
  const [defaultMobileTab, setDefaultMobileTab] = useState<"pdf" | "notes">(
    "pdf"
  );
  const [cacheCleared, setCacheCleared] = useState(false);
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedTimer = localStorage.getItem("solvedesk:defaultTimerMins");
      if (savedTimer) {
        const parsed = Number(savedTimer);
        if (!Number.isNaN(parsed) && parsed > 0) setDefaultTimerMins(parsed);
      }
      const savedTab = localStorage.getItem("solvedesk:defaultMobileTab");
      if (savedTab === "pdf" || savedTab === "notes") {
        setDefaultMobileTab(savedTab);
      }
    } catch {
      // Ignore storage access issues
    }
  }, []);

  const handleTimerChange = (mins: number) => {
    setDefaultTimerMins(mins);
    try {
      localStorage.setItem("solvedesk:defaultTimerMins", String(mins));
    } catch {
      // Ignore storage errors
    }
    setPrefsSaved(true);
    setTimeout(() => setPrefsSaved(false), 2000);
  };

  const handleMobileTabChange = (tab: "pdf" | "notes") => {
    setDefaultMobileTab(tab);
    try {
      localStorage.setItem("solvedesk:defaultMobileTab", tab);
    } catch {
      // Ignore storage errors
    }
    setPrefsSaved(true);
    setTimeout(() => setPrefsSaved(false), 2000);
  };

  const handleClearCache = () => {
    queryClient.clear();
    setCacheCleared(true);
    setTimeout(() => setCacheCleared(false), 2500);
  };

  const handleSignOut = async () => {
    try {
      setIsSigningOut(true);
      await signOut({
        fetchOptions: {
          onSuccess: () => {
            window.location.replace("/login");
          },
        },
      });
      window.location.replace("/login");
    } catch (err) {
      console.error("Sign out error:", err);
      window.location.replace("/login");
    } finally {
      setIsSigningOut(false);
    }
  };

  if (isPending) {
    return <SettingsSkeleton />;
  }

  const activeTheme = mounted ? theme || "system" : "system";

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeader
        title={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Settings" },
        ]}
        badge="Preferences"
      />

      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-4xl w-full mx-auto space-y-4 sm:space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              Workspace Settings
            </h1>
            <p className="text-xs text-muted-foreground">
              Customize appearance, exam workspace behavior, and account security.
            </p>
          </div>
          {prefsSaved && (
            <span className="text-xs text-emerald-500 flex items-center gap-1 font-medium animate-in fade-in">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              Saved
            </span>
          )}
        </div>

        {/* Appearance Card */}
        <Card className="bg-card shadow-sm border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-500" />
              <span>Appearance</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Choose how SolveDesk looks across your devices.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                id: "light",
                label: "Light",
                desc: "Crisp daylight paper view",
                icon: Sun,
              },
              {
                id: "dark",
                label: "Dark",
                desc: "Low-glare night study mode",
                icon: Moon,
              },
              {
                id: "system",
                label: "System",
                desc: "Match your OS theme",
                icon: Monitor,
              },
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = activeTheme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTheme(item.id)}
                  className={cn(
                    "p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3",
                    isSelected
                      ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                      : "border-border bg-muted/20 hover:bg-muted/40"
                  )}
                >
                  <div
                    className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border",
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-muted-foreground border-border"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-foreground">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {item.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Study & Workspace Preferences */}
        <Card className="bg-card shadow-sm border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Sliders className="w-4 h-4 text-primary" />
              <span>Study &amp; Paper Workspace</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Configure defaults for timed PYQ practice and mobile layout.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Default Exam Timer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-primary" />
                  Default Exam Practice Timer
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Preferred countdown duration for timed paper sessions.
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {TIMER_PRESETS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleTimerChange(mins)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer",
                      defaultTimerMins === mins
                        ? "bg-primary text-primary-foreground border-primary font-semibold"
                        : "bg-muted/30 text-muted-foreground border-border hover:text-foreground"
                    )}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            {/* Default Mobile Tab */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-border/60">
              <div>
                <div className="text-xs font-semibold text-foreground">
                  Default Mobile Workspace Tab
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Which pane opens first when viewing a paper on mobile screens.
                </p>
              </div>
              <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-lg border border-border w-fit">
                {(
                  [
                    { id: "pdf", label: "Question Paper" },
                    { id: "notes", label: "Notes & Formulas" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleMobileTabChange(tab.id)}
                    className={cn(
                      "px-3 py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer",
                      defaultMobileTab === tab.id
                        ? "bg-card text-foreground shadow-xs font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clear Local Cache */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-border/60">
              <div>
                <div className="text-xs font-semibold text-foreground">
                  Workspace Query Cache
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Clear cached papers, courses, and notes to force a fresh sync from the database.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleClearCache}
                className="gap-1.5 text-xs h-8 px-3 cursor-pointer w-fit"
              >
                {cacheCleared ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Cache Cleared</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>Clear Cache</span>
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Account & Security */}
        <Card className="bg-card shadow-sm border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-500" />
              <span>Account &amp; Security</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {session?.user
                ? `Signed in as ${session.user.email}`
                : "Manage your profile, password, and active session."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Link
              href="/profile"
              className="flex items-center justify-between p-3 rounded-lg border border-border/70 bg-muted/20 hover:bg-muted/40 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <User className="w-4 h-4 text-primary shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-foreground">
                    Profile &amp; Exam Goals
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Update your display name, target exam, and score goal.
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
            </Link>

            <Link
              href="/forgot-password"
              className="flex items-center justify-between p-3 rounded-lg border border-border/70 bg-muted/20 hover:bg-muted/40 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <KeyRound className="w-4 h-4 text-amber-500 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-foreground">
                    Reset Password
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Request a password recovery link via email.
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
            </Link>

            {session?.user && (
              <div className="pt-2 flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                  className="gap-1.5 text-xs text-destructive hover:text-destructive h-8 px-3 cursor-pointer"
                >
                  {isSigningOut ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogOut className="w-3.5 h-3.5" />
                  )}
                  <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Keyboard Shortcuts */}
        <Card className="bg-card shadow-sm border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-purple-500" />
              <span>Keyboard Shortcuts</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {[
              { keys: "Ctrl + K", desc: "Open Global Quick Search" },
              { keys: "Ctrl + B", desc: "Toggle Sidebar" },
              { keys: "Enter", desc: "Save inline question label" },
              { keys: "Esc", desc: "Close active modal or dialog" },
            ].map((s) => (
              <div
                key={s.keys}
                className="flex items-center justify-between p-2.5 rounded-lg border border-border/60 bg-muted/15"
              >
                <span className="text-muted-foreground">{s.desc}</span>
                <kbd className="px-2 py-0.5 rounded bg-background border border-border font-mono text-[11px] text-foreground">
                  {s.keys}
                </kbd>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
