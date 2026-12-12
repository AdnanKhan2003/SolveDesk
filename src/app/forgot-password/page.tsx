"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail, ArrowLeft, CheckCircle2, Loader2 } from "@/components/icons/animated-icons";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPasswordReset } from "@/lib/auth-client";
import { usePageTitle } from "@/hooks/use-page-title";

const forgotPasswordSchema = z.strictObject({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
});

type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  usePageTitle("Forgot Password");
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (data: ForgotPasswordInput) => {
    setAuthError(null);
    try {
      const res = await requestPasswordReset({
        email: data.email,
        redirectTo: `${typeof window !== "undefined" ? window.location.origin : ""}/reset-password`,
      });

      if (res.error) {
        setAuthError(
          res.error.message || "Failed to send reset link. Please try again."
        );
      } else {
        setSubmittedEmail(data.email);
      }
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Failed to request password reset. Please try again."
      );
    }
  };

  return (
    <AuthSplitLayout>
      {submittedEmail ? (
        <div className="space-y-5">
          <div className="w-11 h-11 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Check your email
            </h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              We sent password reset instructions to{" "}
              <span className="font-semibold text-foreground">
                {submittedEmail}
              </span>
              .
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-muted/40 border border-border text-[11px] text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Next steps:</p>
            <p>1. Open the email from SolveDesk.</p>
            <p>2. Click the link to set a new password.</p>
            <p className="text-[10px] text-muted-foreground/80 pt-1">
              Did not receive the email? Check your spam folder or try again.
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <Button
              variant="outline"
              onClick={() => setSubmittedEmail(null)}
              className="w-full h-10 rounded-lg text-xs cursor-pointer"
            >
              Resend or use another email
            </Button>
            <Link href="/login" className="w-full">
              <Button
                variant="ghost"
                className="w-full h-9 text-xs text-muted-foreground hover:text-foreground cursor-pointer gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign in</span>
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Reset password
            </h1>
            <p className="text-xs text-muted-foreground">
              Enter your email to receive a password recovery link
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-xs border border-destructive/20 leading-relaxed">
              {authError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground block">
              Email address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="email"
                placeholder="adnan@solvedesk.app"
                {...register("email")}
                className="pl-9 h-10 text-xs rounded-lg bg-card/60"
                autoFocus
              />
            </div>
            {errors.email && (
              <p className="text-[11px] text-destructive">
                {errors.email.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full h-10 rounded-lg text-xs font-semibold cursor-pointer"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                Sending reset link...
              </>
            ) : (
              "Send reset link"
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
      )}
    </AuthSplitLayout>
  );
}
