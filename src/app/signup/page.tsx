"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
  Target,
} from "lucide-react";
import { SolveDeskLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { signUp } from "@/lib/auth-client";
import { ThemeToggle } from "@/components/theme-toggle";

const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  targetExam: z.string().min(2, "Target exam is required"),
});

type SignupInput = z.infer<typeof signupSchema>;

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/papers";
  const [authError, setAuthError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      targetExam: "GATE CSE 2025",
    },
  });

  const onSubmit = async (data: SignupInput) => {
    setAuthError(null);
    try {
      const res = await signUp.email({
        name: data.name,
        email: data.email,
        password: data.password,
      });

      if (res.error) {
        setAuthError(res.error.message || "Failed to create account");
      } else {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Failed to sign up. Please try again."
      );
    }
  };

  return (
    <Card className="border-border/80 shadow-md">
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="pt-6 space-y-4">
          <div className="space-y-1 text-center">
            <h1 className="text-xl font-bold tracking-tight">
              Create an Account
            </h1>
            <p className="text-xs text-muted-foreground">
              Sign up to save notes, pin formulas, and track PYQ progress
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-md bg-destructive/10 text-destructive text-xs border border-destructive/20 leading-relaxed">
              {authError}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-medium block">Full name</label>
            <div className="relative">
              <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Adnan"
                {...register("name")}
                className="pl-9 text-xs"
              />
            </div>
            {errors.name && (
              <p className="text-[11px] text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium block">Target Exam</label>
            <div className="relative">
              <Target className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="e.g. GATE CSE, JEE Advanced"
                {...register("targetExam")}
                className="pl-9 text-xs"
              />
            </div>
            {errors.targetExam && (
              <p className="text-[11px] text-destructive">
                {errors.targetExam.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium block">Email address</label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="email"
                placeholder="aspirant@solvedesk.dev"
                {...register("email")}
                className="pl-9 text-xs"
              />
            </div>
            {errors.email && (
              <p className="text-[11px] text-destructive">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium block">Password</label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                {...register("password")}
                className="pl-9 pr-9 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors focus:outline-none cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="text-[11px] text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full text-xs font-semibold mt-2"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                Creating account...
              </>
            ) : (
              "Create Account"
            )}
          </Button>
        </CardContent>

        <CardFooter className="pb-6 pt-0 flex flex-col gap-3 text-center border-t border-border/50 mt-4">
          <p className="text-xs text-muted-foreground mt-3">
            Already registered?{" "}
            <Link
              href="/login"
              className="font-semibold text-primary hover:underline"
            >
              Sign in
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}

export default function SignupPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 bg-background relative select-none">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm space-y-6">
        {/* Brand */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shadow-sm">
              <SolveDeskLogo size={22} />
            </div>
            <span className="font-extrabold text-lg tracking-tight">
              SolveDesk
            </span>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground uppercase tracking-widest">
            Distraction-Free PYQ Engine
          </span>
        </div>

        <Suspense
          fallback={
            <div className="flex justify-center p-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          }
        >
          <SignupForm />
        </Suspense>
      </div>
    </div>
  );
}
