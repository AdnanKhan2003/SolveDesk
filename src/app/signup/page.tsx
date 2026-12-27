"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2, Lock, Mail, User } from "@/components/icons/animated-icons";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { AuthCardSkeleton } from "@/components/common/skeletons";
import { TargetExamsInput } from "@/components/common/target-exams-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { safeCallbackUrl, signUp } from "@/lib/auth-client";
import { usePageTitle } from "@/hooks/use-page-title";

const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  targetExam: z.string().min(2, "Target exam is required"),
});

type SignupInput = z.infer<typeof signupSchema>;

function SignupForm() {
  usePageTitle("Create Account");
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));
  const [authError, setAuthError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      targetExam: "GATE CSE 2026",
    },
  });

  const targetExamValue = watch("targetExam");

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
        // Persist selected target exams/courses on the new user profile
        await fetch("/api/v1/user/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: data.name,
            targetExam: data.targetExam,
          }),
        }).catch(() => {});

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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Create your account
        </h1>
        <p className="text-xs text-muted-foreground">
          Save notes, formulas, and track PYQ progress
        </p>
      </div>

      {authError && (
        <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-xs border border-destructive/20 leading-relaxed">
          {authError}
        </div>
      )}

      <div className="space-y-3.5">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground block">
            Full name
          </label>
          <div className="relative">
            <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Adnan"
              {...register("name")}
              className="pl-9 h-10 text-xs rounded-lg bg-card/60"
            />
          </div>
          {errors.name && (
            <p className="text-[11px] text-destructive">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground block">
            Target Exams / Courses
          </label>
          <TargetExamsInput
            value={targetExamValue}
            onChange={(val) =>
              setValue("targetExam", val, { shouldValidate: true })
            }
            compact
          />
          {errors.targetExam && (
            <p className="text-[11px] text-destructive">
              {errors.targetExam.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground block">
            Email address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="email"
              placeholder="aspirant@solvedesk.app"
              {...register("email")}
              className="pl-9 h-10 text-xs rounded-lg bg-card/60"
            />
          </div>
          {errors.email && (
            <p className="text-[11px] text-destructive">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground block">
            Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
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
      </div>

      <Button
        type="submit"
        className="w-full h-10 rounded-lg text-xs font-semibold cursor-pointer"
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
            Creating account...
          </>
        ) : (
          "Create account"
        )}
      </Button>

      <p className="text-xs text-muted-foreground text-center pt-1">
        Already registered?{" "}
        <Link
          href="/login"
          className="font-semibold text-foreground hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}

export default function SignupPage() {
  return (
    <AuthSplitLayout>
      <Suspense fallback={<AuthCardSkeleton fields={4} showFooter />}>
        <SignupForm />
      </Suspense>
    </AuthSplitLayout>
  );
}
