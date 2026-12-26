"use client";

import React from "react";
import * as Lucide from "lucide-react";
import type { LucideProps } from "lucide-react";
import { cn } from "@/lib/utils";

type MotionPreset =
  | "pop"
  | "nudgeRight"
  | "nudgeLeft"
  | "tilt"
  | "spin90"
  | "spin45"
  | "spin180"
  | "ccw"
  | "pulseUp";

const PRESET_CLASS: Record<MotionPreset, string> = {
  pop: "sd-icon-pop",
  nudgeRight: "sd-icon-nudge-right",
  nudgeLeft: "sd-icon-nudge-left",
  tilt: "sd-icon-tilt",
  spin90: "sd-icon-spin-90",
  spin45: "sd-icon-spin-45",
  spin180: "sd-icon-spin-180",
  ccw: "sd-icon-ccw",
  pulseUp: "sd-icon-up",
};

function withMotionIcon(
  Icon: React.ComponentType<LucideProps>,
  preset: MotionPreset = "pop"
) {
  const AnimatedWrapper = React.forwardRef<SVGSVGElement, LucideProps>(
    ({ className, ...props }, ref) => (
      <Icon
        ref={ref}
        className={cn("sd-icon", PRESET_CLASS[preset], className)}
        {...props}
      />
    )
  );
  AnimatedWrapper.displayName = `Animated(${Icon.displayName || "Icon"})`;
  return AnimatedWrapper;
}

export const AlertCircle = withMotionIcon(Lucide.AlertCircle, "pop");
export const AlertTriangle = withMotionIcon(Lucide.AlertTriangle, "tilt");
export const ArrowLeft = withMotionIcon(Lucide.ArrowLeft, "nudgeLeft");
export const ArrowRight = withMotionIcon(Lucide.ArrowRight, "nudgeRight");
export const Award = withMotionIcon(Lucide.Award, "tilt");
export const BadgeCheck = withMotionIcon(Lucide.BadgeCheck, "pop");
export const Bookmark = withMotionIcon(Lucide.Bookmark, "pulseUp");
export const BookOpen = withMotionIcon(Lucide.BookOpen, "pop");
export const CalendarDays = withMotionIcon(Lucide.CalendarDays, "pop");
export const CheckCheck = withMotionIcon(Lucide.CheckCheck, "pop");
export const CheckCircle2 = withMotionIcon(Lucide.CheckCircle2, "pop");
export const ChevronDown = withMotionIcon(Lucide.ChevronDown, "pop");
export const ChevronLeft = withMotionIcon(Lucide.ChevronLeft, "nudgeLeft");
export const ChevronRight = withMotionIcon(Lucide.ChevronRight, "nudgeRight");
export const Circle = withMotionIcon(Lucide.Circle, "pop");
export const Clock = withMotionIcon(Lucide.Clock, "tilt");
export const Crop = withMotionIcon(Lucide.Crop, "pop");
export const Database = withMotionIcon(Lucide.Database, "pop");
export const Eye = withMotionIcon(Lucide.Eye, "pop");
export const EyeOff = withMotionIcon(Lucide.EyeOff, "pop");
export const FileCheck = withMotionIcon(Lucide.FileCheck, "pop");
export const FileQuestion = withMotionIcon(Lucide.FileQuestion, "tilt");
export const FileText = withMotionIcon(Lucide.FileText, "pop");
export const GraduationCap = withMotionIcon(Lucide.GraduationCap, "tilt");
export const HelpCircle = withMotionIcon(Lucide.HelpCircle, "tilt");
export const Keyboard = withMotionIcon(Lucide.Keyboard, "pop");
export const KeyRound = withMotionIcon(Lucide.KeyRound, "tilt");
export const LayoutDashboard = withMotionIcon(Lucide.LayoutDashboard, "pop");
export const LayoutGrid = withMotionIcon(Lucide.LayoutGrid, "pop");
export const Loader2 = Lucide.Loader2;
export const Lock = withMotionIcon(Lucide.Lock, "tilt");
export const LogIn = withMotionIcon(Lucide.LogIn, "nudgeRight");
export const LogOut = withMotionIcon(Lucide.LogOut, "nudgeRight");
export const Mail = withMotionIcon(Lucide.Mail, "tilt");
export const Monitor = withMotionIcon(Lucide.Monitor, "pop");
export const Moon = withMotionIcon(Lucide.Moon, "tilt");
export const PanelLeft = withMotionIcon(Lucide.PanelLeft, "nudgeLeft");
export const Pause = withMotionIcon(Lucide.Pause, "pop");
export const Pencil = withMotionIcon(Lucide.Pencil, "tilt");
export const Play = withMotionIcon(Lucide.Play, "nudgeRight");
export const Plus = withMotionIcon(Lucide.Plus, "spin90");
export const Printer = withMotionIcon(Lucide.Printer, "pop");
export const RefreshCw = withMotionIcon(Lucide.RefreshCw, "spin180");
export const RotateCcw = withMotionIcon(Lucide.RotateCcw, "ccw");
export const Save = withMotionIcon(Lucide.Save, "pop");
export const Search = withMotionIcon(Lucide.Search, "tilt");
export const Settings = withMotionIcon(Lucide.Settings, "spin90");
export const Shield = withMotionIcon(Lucide.Shield, "pop");
export const ShieldCheck = withMotionIcon(Lucide.ShieldCheck, "pop");
export const Sigma = withMotionIcon(Lucide.Sigma, "pop");
export const Sliders = withMotionIcon(Lucide.Sliders, "pop");
export const Sparkles = withMotionIcon(Lucide.Sparkles, "tilt");
export const StickyNote = withMotionIcon(Lucide.StickyNote, "tilt");
export const Sun = withMotionIcon(Lucide.Sun, "spin45");
export const Target = withMotionIcon(Lucide.Target, "pop");
export const Timer = withMotionIcon(Lucide.Timer, "tilt");
export const Trash2 = withMotionIcon(Lucide.Trash2, "tilt");
export const Trophy = withMotionIcon(Lucide.Trophy, "tilt");
export const Upload = withMotionIcon(Lucide.Upload, "pulseUp");
export const User = withMotionIcon(Lucide.User, "pop");
export const UserCheck = withMotionIcon(Lucide.UserCheck, "pop");
export const X = withMotionIcon(Lucide.X, "spin90");
export const ZoomIn = withMotionIcon(Lucide.ZoomIn, "pop");
export const ZoomOut = withMotionIcon(Lucide.ZoomOut, "pop");
