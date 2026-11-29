"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { SolveDeskLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { resetPassword } from "@/lib/auth-client";

const resetPasswordSchema = z
  .strictObject({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(100, "Password is too long"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const errorParam = searchParams.get("error");

  const [authError, setAuthError] = useState<string | null>(
    errorParam === "INVALID_TOKEN"
      ? "This password reset link is invalid or has expired."
      : null
  );
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (data: ResetPasswordInput) => {
    if (!token) {
      setAuthError("Missing reset token. Please request a new password reset link.");
      return;
    }

    setAuthError(null);
    try {
      const res = await resetPassword({
        newPassword: data.password,
        token,
      });

      if (res.error) {
        setAuthError(res.error.message || "Failed to reset password. Link may be expired.");
      } else {
        setResetSuccess(true);
        setTimeout(() => {
          router.push("/login");
          router.refresh();
        }, 2000);
      }
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while resetting your password."
      );
    }
  };

  if (!token && !errorParam) {
    return (
      <Card className="border-border/80 shadow-md">
        <CardContent className="pt-6 pb-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              Missing Reset Token
            </h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              No reset token was found in the link. Please request a new password recovery link.
            </p>
          </div>
          <Link href="/forgot-password" className="w-full block">
            <Button size="sm" className="w-full text-xs cursor-pointer">
              Request New Link
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (resetSuccess) {
    return (
      <Card className="border-border/80 shadow-md">
        <CardContent className="pt-6 pb-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              Password Reset Complete!
            </h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Your password has been securely updated. Redirecting you to sign in...
            </p>
          </div>
          <Link href="/login" className="w-full block">
            <Button size="sm" className="w-full text-xs cursor-pointer">
              Proceed to Sign In
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/80 shadow-md">
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="pt-6 space-y-4">
          <div className="space-y-1 text-center">
            <h1 className="text-xl font-bold tracking-tight">Create New Password</h1>
            <p className="text-xs text-muted-foreground">
              Enter and confirm your new account password below
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-md bg-destructive/10 text-destructive text-xs border border-destructive/20 leading-relaxed">
              {authError}
            </div>
          )}

          {/* New Password */}
          <div className="space-y-1">
            <label className="text-xs font-medium block">New Password</label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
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

          {/* Confirm Password */}
          <div className="space-y-1">
            <label className="text-xs font-medium block">Confirm New Password</label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Repeat your new password"
                {...register("confirmPassword")}
                className="pl-9 pr-9 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors focus:outline-none cursor-pointer"
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
              >
                {showConfirmPassword ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-[11px] text-destructive">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full text-xs font-semibold cursor-pointer"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                Updating password...
              </>
            ) : (
              "Update Password"
            )}
          </Button>

          <div className="text-center pt-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-medium transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </CardContent>
      </form>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-background select-none">
      <div className="w-full max-w-sm space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center justify-center space-y-2 text-center">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shadow-sm">
            <SolveDeskLogo size={26} />
          </div>
          <div className="flex items-center gap-1.5 justify-center">
            <span className="text-base font-bold tracking-tight text-foreground">
              SolveDesk
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border">
              v1.0
            </span>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="flex items-center justify-center p-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
