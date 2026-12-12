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
} from "@/components/icons/animated-icons";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { AuthCardSkeleton } from "@/components/common/skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resetPassword } from "@/lib/auth-client";
import { usePageTitle } from "@/hooks/use-page-title";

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
  usePageTitle("Reset Password");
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
      setAuthError(
        "Missing reset token. Please request a new password reset link."
      );
      return;
    }

    setAuthError(null);
    try {
      const res = await resetPassword({
        newPassword: data.password,
        token,
      });

      if (res.error) {
        setAuthError(
          res.error.message || "Failed to reset password. Link may be expired."
        );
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
      <div className="space-y-5">
        <div className="w-11 h-11 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Missing reset token
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            No reset token was found in the link. Please request a new password
            recovery link.
          </p>
        </div>
        <Link href="/forgot-password" className="w-full block">
          <Button className="w-full h-10 rounded-lg text-xs font-semibold cursor-pointer">
            Request new link
          </Button>
        </Link>
      </div>
    );
  }

  if (resetSuccess) {
    return (
      <div className="space-y-5">
        <div className="w-11 h-11 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Password updated
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Your password has been securely updated. Redirecting you to sign
            in...
          </p>
        </div>
        <Link href="/login" className="w-full block">
          <Button className="w-full h-10 rounded-lg text-xs font-semibold cursor-pointer">
            Proceed to Sign in
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Create new password
        </h1>
        <p className="text-xs text-muted-foreground">
          Enter and confirm your new account password below
        </p>
      </div>

      {authError && (
        <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-xs border border-destructive/20 leading-relaxed">
          {authError}
        </div>
      )}

      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground block">
            New password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="At least 8 characters"
              {...register("password")}
              className="pl-9 pr-9 h-10 text-xs rounded-lg bg-card/60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors focus:outline-none cursor-pointer"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-[11px] text-destructive">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground block">
            Confirm new password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Repeat your new password"
              {...register("confirmPassword")}
              className="pl-9 pr-9 h-10 text-xs rounded-lg bg-card/60"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors focus:outline-none cursor-pointer"
              aria-label={
                showConfirmPassword ? "Hide password" : "Show password"
              }
            >
              {showConfirmPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-[11px] text-destructive">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>
      </div>

      <Button
        type="submit"
        className="w-full h-10 rounded-lg text-xs font-semibold cursor-pointer"
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
            Updating password...
          </>
        ) : (
          "Update password"
        )}
      </Button>

      <div className="text-center pt-1">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-medium transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign in</span>
        </Link>
      </div>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthSplitLayout>
      <Suspense fallback={<AuthCardSkeleton fields={2} />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthSplitLayout>
  );
}
