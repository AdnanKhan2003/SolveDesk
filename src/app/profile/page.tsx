"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Target,
  Database,
  Save,
  CheckCircle2,
  LogOut,
  LogIn,
  Loader2,
  ShieldCheck,
  Shield,
  Sparkles,
  Trophy,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSession, signOut } from "@/lib/auth-client";
import { PageHeader } from "@/components/common/page-header";
import { UserAvatar } from "@/components/common/user-avatar";
import { ProfileSkeleton } from "@/components/common/skeletons";

const POPULAR_EXAMS = [
  "GATE CSE 2025",
  "GATE Mechanical",
  "GATE ECE",
  "JEE Advanced",
  "NEET UG",
  "UPSC CSAT",
  "CAT 2025",
  "GRE / GMAT",
  "SSC CGL",
];

const POPULAR_SCORES = [
  "85+ Marks / Top 100 AIR",
  "99.5+ Percentile",
  "AIR < 500",
  "700+ Score",
  "180+ Marks",
];

export default function ProfilePage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  
  const [name, setName] = useState("Adnan");
  const [email, setEmail] = useState("adnan@solvedesk.app");
  const [examTarget, setExamTarget] = useState("GATE CSE 2025");
  const [targetScore, setTargetScore] = useState("Top 100 Rank / 85+ Marks");
  const [role, setRole] = useState("user");
  
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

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

  useEffect(() => {
    if (session?.user) {
      if (session.user.name) setName(session.user.name);
      if (session.user.email) setEmail(session.user.email);
      const userAny = session.user as Record<string, unknown>;
      if (userAny.targetExam && typeof userAny.targetExam === "string") {
        setExamTarget(userAny.targetExam);
      }
      if (userAny.targetScore && typeof userAny.targetScore === "string") {
        setTargetScore(userAny.targetScore);
      }
      if (userAny.role && typeof userAny.role === "string") {
        setRole(userAny.role);
      }
    }
  }, [session]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    setSaved(false);

    try {
      const res = await fetch("/api/v1/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          targetExam: examTarget.trim(),
          targetScore: targetScore.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to save profile");
      }

      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error("[ProfilePage] Save error:", err);
      setSaveError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsSaving(false);
    }
  };

  if (isPending) {
    return <ProfileSkeleton />;
  }

  const isAdmin = role === "admin";

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Reusable Page Header with Breadcrumbs */}
      <PageHeader
        title={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Profile & Settings" },
        ]}
        badge="Account"
      >
        {session?.user ? (
          <Button
            variant="outline"
            size="xs"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="gap-1 text-xs text-destructive hover:text-destructive cursor-pointer h-7 px-2 sm:px-2.5"
          >
            {isSigningOut ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LogOut className="w-3.5 h-3.5" />
            )}
            <span className="hidden xs:inline">{isSigningOut ? "Signing out..." : "Sign Out"}</span>
          </Button>
        ) : (
          <Link href="/login">
            <Button size="xs" variant="outline" className="gap-1 text-xs cursor-pointer h-7 px-2 sm:px-2.5">
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </Button>
          </Link>
        )}
      </PageHeader>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-4xl w-full mx-auto space-y-4 sm:space-y-6">
        <form onSubmit={handleSave} className="space-y-4 sm:space-y-6">
          {/* Profile Card with UserAvatar and Role badge */}
          <Card className="bg-card shadow-sm border-border">
            <CardHeader className="flex flex-col xs:flex-row xs:items-center justify-between pb-3 gap-2">
              <CardTitle className="text-sm font-bold flex items-center gap-3">
                <UserAvatar name={name} email={email} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-foreground truncate">{name}</span>
                    {isAdmin ? (
                      <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] gap-1 font-semibold">
                        <ShieldCheck className="w-3 h-3" />
                        Admin Watcher
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px] font-medium">
                        Student Aspirant
                      </Badge>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground font-normal truncate">
                    {email}
                  </div>
                </div>
              </CardTitle>
              <Badge variant="outline" className="text-[10px] font-mono self-start xs:self-center shrink-0">
                {session?.user ? "Authenticated" : "Guest Mode"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Full Name
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="text-xs"
                    placeholder="Enter your name"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Email Address
                  </label>
                  <Input
                    type="email"
                    value={email}
                    disabled
                    className="text-xs bg-muted/40 cursor-not-allowed opacity-80"
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Email is managed by your authentication provider.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Exam Goals Card (Target Exam & Target Score) */}
          <Card className="bg-card shadow-sm border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-500" />
                <span>Target Exam & Aspirations</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Customize your target exam and desired score. You can choose from popular exams or type any custom competitive/university test.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Primary Target Exam */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-primary" />
                    Target Exam Name
                  </label>
                  <span className="text-[11px] text-muted-foreground">
                    Free-text: Type any exam or pick below
                  </span>
                </div>
                <Input
                  value={examTarget}
                  onChange={(e) => setExamTarget(e.target.value)}
                  placeholder="e.g. GATE CSE 2025, UPSC CSAT, BITS HD..."
                  className="text-xs h-9 font-medium"
                />

                {/* Popular Exam Presets */}
                <div className="pt-1">
                  <div className="text-[10px] font-semibold text-muted-foreground mb-1.5 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    Popular suggestions (click to auto-fill):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_EXAMS.map((exam) => (
                      <button
                        key={exam}
                        type="button"
                        onClick={() => setExamTarget(exam)}
                        className={`text-[11px] px-2.5 py-1 rounded-md border transition-all cursor-pointer ${
                          examTarget === exam
                            ? "bg-primary text-primary-foreground border-primary font-medium shadow-xs"
                            : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground border-border/70"
                        }`}
                      >
                        {exam}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Target Score / Goal */}
              <div className="space-y-2 pt-2 border-t border-border/50">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-500" />
                    Target Score / Percentile / Rank Goal
                  </label>
                  <span className="text-[11px] text-muted-foreground">
                    Your personal benchmark
                  </span>
                </div>
                <Input
                  value={targetScore}
                  onChange={(e) => setTargetScore(e.target.value)}
                  placeholder="e.g. 85+ Marks, Top 100 AIR, 99.5%ile..."
                  className="text-xs h-9"
                />

                {/* Popular Target Scores */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {POPULAR_SCORES.map((score) => (
                    <button
                      key={score}
                      type="button"
                      onClick={() => setTargetScore(score)}
                      className={`text-[11px] px-2.5 py-1 rounded-md border transition-all cursor-pointer ${
                        targetScore === score
                          ? "bg-amber-500 text-white border-amber-600 font-medium shadow-xs dark:bg-amber-600"
                          : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground border-border/70"
                      }`}
                    >
                      {score}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Access Control & Tenant Model Info */}
          <Card className="bg-card shadow-sm border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" />
                <span>Access Level & Privacy Model</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-muted/40 border border-border/60">
                <div>
                  <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    {isAdmin ? (
                      <>
                        <ShieldCheck className="w-4 h-4 text-amber-500" />
                        <span>Administrator / Universal Watcher</span>
                      </>
                    ) : (
                      <>
                        <Shield className="w-4 h-4 text-emerald-500" />
                        <span>Student Workspace (Strict Isolation)</span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {isAdmin
                      ? "Universal Access: As an administrator, you can view papers across all registered students in Watcher Mode and audit test activity."
                      : "Multi-Tenant Isolation: You read and mutate only your own paper attempts, questions, doubts, and revision notes. Your data is private."}
                  </div>
                </div>
                <Badge
                  variant={isAdmin ? "default" : "secondary"}
                  className={`text-[10px] uppercase font-mono self-start sm:self-center shrink-0 ${
                    isAdmin ? "bg-amber-500 hover:bg-amber-600 text-white" : ""
                  }`}
                >
                  Role: {role}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                <div className="p-2.5 rounded-md bg-muted/20 border border-border/50 text-[11px]">
                  <span className="font-semibold text-foreground block">Tenant Guard</span>
                  <span className="text-muted-foreground text-[10px]">Strict SQL row-level scoping by userId</span>
                </div>
                <div className="p-2.5 rounded-md bg-muted/20 border border-border/50 text-[11px]">
                  <span className="font-semibold text-foreground block">Session Store</span>
                  <span className="text-muted-foreground text-[10px]">Better Auth cryptographic tokens</span>
                </div>
                <div className="p-2.5 rounded-md bg-muted/20 border border-border/50 text-[11px]">
                  <span className="font-semibold text-foreground block">Database Engine</span>
                  <span className="text-muted-foreground text-[10px]">Supabase PostgreSQL + Drizzle</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Save Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-2">
            {saveError && (
              <span className="text-xs text-destructive font-medium">
                {saveError}
              </span>
            )}
            {saved && (
              <span className="text-xs text-emerald-500 flex items-center gap-1 font-medium animate-in fade-in">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                Preferences updated successfully!
              </span>
            )}
            <Button
              type="submit"
              size="sm"
              disabled={isSaving}
              className="gap-2 font-semibold cursor-pointer w-full sm:w-auto"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{isSaving ? "Saving..." : "Save Preferences"}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
