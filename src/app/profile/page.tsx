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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSession, signOut } from "@/lib/auth-client";
import { PageHeader } from "@/components/common/page-header";
import { UserAvatar } from "@/components/common/user-avatar";
import { ProfileSkeleton } from "@/components/common/skeletons";

export default function ProfilePage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [name, setName] = useState("Adnan");
  const [email, setEmail] = useState("adnan@solvedesk.app");
  const [examTarget, setExamTarget] = useState("GATE CSE 2025");
  const [targetScore, setTargetScore] = useState("Top 100 Rank / 85+ Marks");
  const [saved, setSaved] = useState(false);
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
    }
  }, [session]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (isPending) {
    return <ProfileSkeleton />;
  }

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
            className="gap-1 text-xs text-destructive hover:text-destructive cursor-pointer"
          >
            {isSigningOut ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LogOut className="w-3.5 h-3.5" />
            )}
            <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
          </Button>
        ) : (
          <Link href="/login">
            <Button size="xs" variant="outline" className="gap-1 text-xs cursor-pointer">
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </Button>
          </Link>
        )}
      </PageHeader>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto p-6 max-w-4xl w-full mx-auto space-y-6">
        <form onSubmit={handleSave} className="space-y-6">
          {/* Profile Card with UserAvatar */}
          <Card className="bg-card shadow-sm border-border">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-3">
                <UserAvatar name={name} email={email} size="md" />
                <div>
                  <div className="text-sm font-bold text-foreground">{name}</div>
                  <div className="text-[11px] text-muted-foreground font-normal">
                    {email}
                  </div>
                </div>
              </CardTitle>
              <Badge variant="outline" className="text-[10px] font-mono">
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
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Email Address
                  </label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Exam Goals Card */}
          <Card className="bg-card shadow-sm border-border">
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-500" />
                <span>Target Goals</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Primary Target Exam
                  </label>
                  <Input
                    value={examTarget}
                    onChange={(e) => setExamTarget(e.target.value)}
                    className="text-xs"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Target Score / Goal
                  </label>
                  <Input
                    value={targetScore}
                    onChange={(e) => setTargetScore(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Database & Auth Status */}
          <Card className="bg-card shadow-sm border-border">
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Database className="w-4 h-4 text-primary" />
                <span>Backend & System Health</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-xs py-1 border-b border-border/60">
                <span className="text-muted-foreground">Authentication Service</span>
                <Badge variant="outline" className="text-emerald-500 font-mono text-[10px]">
                  Better Auth Configured
                </Badge>
              </div>

              <div className="flex items-center justify-between text-xs py-1 border-b border-border/60">
                <span className="text-muted-foreground">Database Engine</span>
                <Badge variant="outline" className="text-emerald-500 font-mono text-[10px]">
                  PostgreSQL + Drizzle ORM
                </Badge>
              </div>

              <div className="flex items-center justify-between text-xs py-1">
                <span className="text-muted-foreground">Validation Layer</span>
                <Badge variant="outline" className="text-emerald-500 font-mono text-[10px]">
                  Zod Schema Validated
                </Badge>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-end gap-3 pt-2">
            {saved && (
              <span className="text-xs text-emerald-500 flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Settings saved!
              </span>
            )}
            <Button type="submit" size="sm" className="gap-2 font-semibold">
              <Save className="w-3.5 h-3.5" />
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
