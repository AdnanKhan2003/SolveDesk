"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Mail,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  KeyRound,
} from "lucide-react";
import { SolveDeskLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { requestPasswordReset } from "@/lib/auth-client";

const forgotPasswordSchema = z.strictObject({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
});

type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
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
        setAuthError(res.error.message || "Failed to send reset link. Please try again.");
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

        {submittedEmail ? (
          /* Success Card */
          <Card className="border-border/80 shadow-md">
            <CardContent className="pt-6 pb-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h1 className="text-lg font-bold tracking-tight text-foreground">
                  Check your email
                </h1>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  We have sent password reset instructions to{" "}
                  <span className="font-semibold text-foreground">
                    {submittedEmail}
                  </span>
                  .
                </p>
              </div>

              <div className="p-3 rounded-lg bg-muted/40 border border-border text-[11px] text-muted-foreground text-left space-y-1">
                <p className="font-medium text-foreground">Next steps:</p>
                <p>1. Open the email from SolveDesk.</p>
                <p>2. Click the link to set a new password.</p>
                <p className="text-[10px] text-muted-foreground/80 pt-1">
                  Did not receive the email? Check your spam folder or try again.
                </p>
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSubmittedEmail(null)}
                  className="w-full text-xs cursor-pointer"
                >
                  Resend or use another email
                </Button>
                <Link href="/login" className="w-full">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs text-muted-foreground hover:text-foreground cursor-pointer gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign In</span>
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          /* Request Form Card */
          <Card className="border-border/80 shadow-md">
            <form onSubmit={handleSubmit(onSubmit)}>
              <CardContent className="pt-6 space-y-4">
                <div className="space-y-1 text-center">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center mx-auto mb-2">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <h1 className="text-xl font-bold tracking-tight">
                    Reset Password
                  </h1>
                  <p className="text-xs text-muted-foreground">
                    Enter your email to receive a password recovery link
                  </p>
                </div>

                {authError && (
                  <div className="p-3 rounded-md bg-destructive/10 text-destructive text-xs border border-destructive/20 leading-relaxed">
                    {authError}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-medium block">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="email"
                      placeholder="aspirant@solvedesk.dev"
                      {...register("email")}
                      className="pl-9 text-xs"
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
                  className="w-full text-xs font-semibold cursor-pointer"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                      Sending reset link...
                    </>
                  ) : (
                    "Send Reset Link"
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
        )}
      </div>
    </div>
  );
}
