"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  BookMarked,
  ArrowLeft,
  Loader2,
  Lock,
  Mail,
  User,
  Target,
} from "lucide-react";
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

export default function SignupPage() {
  const router = useRouter();
  const [authError, setAuthError] = useState<string | null>(null);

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
        router.push("/papers");
        router.refresh();
      }
    } catch (err: any) {
      setAuthError(err?.message || "Something went wrong. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 bg-background relative select-none">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 text-primary shadow-sm mb-1">
            <BookMarked className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            Create Aspirant Account
          </h1>
          <p className="text-xs text-muted-foreground">
            Start solving, linking formulas, and revising
          </p>
        </div>

        {/* Card */}
        <Card className="bg-card shadow-sm border-border">
          <form onSubmit={handleSubmit(onSubmit)}>
            <CardContent className="pt-6 space-y-3.5">
              {authError && (
                <div className="p-3 text-xs rounded-lg bg-destructive/10 border border-destructive/20 text-destructive">
                  {authError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground block">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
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
                <label className="text-xs font-medium text-foreground block">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="email"
                    placeholder="aspirant@solvedesk.app"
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
                <label className="text-xs font-medium text-foreground block">
                  Target Exam
                </label>
                <div className="relative">
                  <Target className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="e.g. GATE CSE 2025"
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
                <label className="text-xs font-medium text-foreground block">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="password"
                    placeholder="••••••••"
                    {...register("password")}
                    className="pl-9 text-xs"
                  />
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

              <Link
                href="/papers"
                className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Continue as Guest</span>
              </Link>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}
