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
  BadgeCheck,
  CalendarDays,
  GraduationCap,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSession, signOut } from "@/lib/auth-client";
import { PageHeader } from "@/components/common/page-header";
import { UserAvatar } from "@/components/common/user-avatar";
import { ProfileSkeleton } from "@/components/common/skeletons";
import { usePapersQuery } from "@/hooks/use-papers-query";
import { useCoursesQuery } from "@/hooks/use-courses-query";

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
  const { data: papers = [] } = usePapersQuery();
  const { data: courses = [] } = useCoursesQuery();
  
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
      />

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-4xl w-full mx-auto space-y-4 sm:space-y-6">
        <form onSubmit={handleSave} className="space-y-4 sm:space-y-6">
          {/* X / Twitter-style Profile Header Card */}
          <Card className="bg-card shadow-sm border-border overflow-hidden p-0">
            {/* Cover Banner */}
            <div className="relative h-28 sm:h-36 w-full bg-gradient-to-r from-primary/25 via-primary/10 to-amber-500/20 border-b border-border/60">
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
                  backgroundSize: "20px 20px",
                }}
              />
            </div>

            {/* Avatar + Action Row + Identity */}
            <div className="px-4 sm:px-6 pb-5">
              <div className="flex items-end justify-between -mt-10 sm:-mt-12 mb-3 gap-3">
                <div className="relative z-10 rounded-full ring-4 ring-card bg-background shadow-md shrink-0 overflow-hidden">
                  <UserAvatar
                    name={name}
                    email={email}
                    size="lg"
                    className="w-20 h-20 sm:w-24 sm:h-24 text-xl sm:text-2xl bg-secondary text-foreground border-0"
                  />
                </div>

                <div className="flex items-center gap-2 pb-1">
                  <a href="#account-details">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="rounded-full px-3.5 h-8 text-xs font-bold border-border hover:bg-muted cursor-pointer"
                    >
                      Edit profile
                    </Button>
                  </a>
                  {session?.user ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="rounded-full px-3 h-8 text-xs font-semibold text-destructive hover:text-destructive border-border cursor-pointer gap-1"
                    >
                      {isSigningOut ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <LogOut className="w-3.5 h-3.5" />
                      )}
                      <span className="hidden xs:inline">
                        {isSigningOut ? "Signing out..." : "Sign Out"}
                      </span>
                    </Button>
                  ) : (
                    <Link href="/login">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        className="rounded-full px-3 h-8 text-xs font-semibold cursor-pointer gap-1"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Sign In</span>
                      </Button>
                    </Link>
                  )}
                </div>
              </div>

              {/* Name + Verified Badge + Handle */}
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-extrabold text-foreground tracking-tight">
                    {name}
                  </h1>
                  {isAdmin ? (
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-bold"
                      title="Admin Watcher"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Admin
                    </span>
                  ) : (
                    <BadgeCheck
                      className="w-4 h-4 text-sky-500 shrink-0"
                      aria-label="Verified Student"
                    />
                  )}
                </div>
                <p className="text-xs text-muted-foreground font-mono">
                  @{email.split("@")[0]} · {email}
                </p>
              </div>

              {/* Bio / Target Summary */}
              <p className="text-xs sm:text-sm text-foreground/90 mt-2.5 leading-relaxed">
                Preparing for{" "}
                <span className="font-semibold text-primary">{examTarget}</span>{" "}
                with goal{" "}
                <span className="font-semibold text-foreground">
                  {targetScore}
                </span>
                .
              </p>

              {/* Metadata Pills */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Target className="w-3.5 h-3.5 text-emerald-500" />
                  {examTarget}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  {targetScore}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5 text-muted-foreground" />
                  SolveDesk Aspirant
                </span>
              </div>

              {/* X-style Following / Stats Row */}
              <div className="flex items-center gap-5 mt-3.5 pt-3 border-t border-border/60 text-xs">
                <Link
                  href="/courses"
                  className="hover:underline inline-flex items-center gap-1"
                >
                  <GraduationCap className="w-3.5 h-3.5 text-primary" />
                  <strong className="text-foreground font-bold">
                    {courses.length}
                  </strong>
                  <span className="text-muted-foreground">Courses &amp; Exams</span>
                </Link>
                <Link
                  href="/papers"
                  className="hover:underline inline-flex items-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5 text-primary" />
                  <strong className="text-foreground font-bold">
                    {papers.length}
                  </strong>
                  <span className="text-muted-foreground">Exam Papers</span>
                </Link>
              </div>
            </div>
          </Card>

          {/* Account Details Card */}
          <Card id="account-details" className="bg-card shadow-sm border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold">Account Details</CardTitle>
              <CardDescription className="text-xs">
                Update your display name shown across your SolveDesk workspace.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-1">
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
