"use client";

import React, { useState, useEffect } from "react";
import { Timer, Play, Pause, RotateCcw, ChevronDown } from "@/components/icons/animated-icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type TimerMode = "stopwatch" | "countdown";

const PRESET_MINUTES = [30, 60, 120, 180];

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

export function ExamTimer() {
  const [mode, setMode] = useState<TimerMode>("stopwatch");
  const [targetMinutes, setTargetMinutes] = useState<number>(60);
  const [seconds, setSeconds] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("solvedesk:defaultTimerMins");
      if (saved) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed) && parsed > 0) {
          setTargetMinutes(parsed);
        }
      }
    } catch {
      // Ignore storage access issues
    }
  }, []);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setSeconds((prev) => {
        if (mode === "countdown") {
          if (prev <= 1) {
            setRunning(false);
            return 0;
          }
          return prev - 1;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running, mode]);

  const switchMode = (nextMode: TimerMode, minutes = targetMinutes) => {
    setRunning(false);
    setMode(nextMode);
    setTargetMinutes(minutes);
    setSeconds(nextMode === "countdown" ? minutes * 60 : 0);
    setMenuOpen(false);
  };

  const handleReset = () => {
    setRunning(false);
    setSeconds(mode === "countdown" ? targetMinutes * 60 : 0);
  };

  const isWarning =
    mode === "countdown" && seconds > 0 && seconds <= 300; // < 5 min
  const isFinished = mode === "countdown" && seconds === 0 && !running;

  return (
    <div className="relative flex items-center gap-1 select-none">
      <div
        className={cn(
          "flex items-center gap-1 rounded-md border px-1.5 h-7 text-xs font-mono transition-colors",
          isWarning
            ? "border-amber-500/60 bg-amber-500/10 text-amber-500"
            : isFinished
            ? "border-rose-500/60 bg-rose-500/10 text-rose-500"
            : running
            ? "border-primary/50 bg-primary/10 text-primary"
            : "border-border bg-background text-muted-foreground"
        )}
      >
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="flex items-center gap-1 hover:text-foreground cursor-pointer"
          title="Configure practice timer (Stopwatch / Countdown)"
        >
          <Timer className="w-3.5 h-3.5 shrink-0" />
          <span className="font-semibold tabular-nums">
            {formatDuration(seconds)}
          </span>
          <ChevronDown className="w-3 h-3 opacity-60 hidden sm:inline" />
        </button>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={() => setRunning((r) => !r)}
          className="h-5 w-5 p-0 hover:bg-muted cursor-pointer"
          title={running ? "Pause timer" : "Start timer"}
        >
          {running ? (
            <Pause className="w-3 h-3" />
          ) : (
            <Play className="w-3 h-3" />
          )}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={handleReset}
          className="h-5 w-5 p-0 hover:bg-muted cursor-pointer hidden xs:inline-flex"
          title="Reset timer"
        >
          <RotateCcw className="w-3 h-3" />
        </Button>
      </div>

      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute right-0 top-9 z-50 w-52 rounded-lg border border-border bg-card p-2.5 shadow-lg space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                Practice Timer
              </span>
              <span className="text-[10px] font-mono uppercase text-muted-foreground">
                {mode}
              </span>
            </div>

            <button
              type="button"
              onClick={() => switchMode("stopwatch")}
              className={cn(
                "w-full text-left px-2.5 py-1.5 rounded-md border text-xs transition-colors cursor-pointer",
                mode === "stopwatch"
                  ? "bg-primary text-primary-foreground border-primary font-semibold"
                  : "border-border hover:bg-muted/60 text-foreground"
              )}
            >
              Stopwatch (Count Up)
            </button>

            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                Countdown Presets
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_MINUTES.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => switchMode("countdown", mins)}
                    className={cn(
                      "px-2 py-1 rounded border text-[11px] font-mono transition-colors cursor-pointer",
                      mode === "countdown" && targetMinutes === mins
                        ? "bg-primary text-primary-foreground border-primary font-bold"
                        : "border-border hover:bg-muted/60 text-foreground"
                    )}
                  >
                    {mins} min
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
