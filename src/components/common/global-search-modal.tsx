"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  GraduationCap,
  BookOpen,
  FileText,
  Sigma,
  StickyNote,

  Loader2,
  ArrowRight,
} from "@/components/icons/animated-icons";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Folder, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import { cn } from "@/lib/utils";

interface GlobalSearchItem {
  id: string;
  type: "course" | "subject" | "unit" | "lesson" | "note" | "formula" | "resource";
  title: string;
  subtitle: string;
  href: string;
}

const TYPE_META: Record<
  GlobalSearchItem["type"],
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  course: { label: "Course", icon: GraduationCap },
  subject: { label: "Subject", icon: BookOpen },
  unit: { label: "Unit", icon: Folder },
  lesson: { label: "Lesson", icon: Layers },
  note: { label: "Note", icon: StickyNote },
  formula: { label: "Formula", icon: Sigma },
  resource: { label: "PDF", icon: FileText },
};

export function openGlobalSearch() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("solvedesk:open-search"));
  }
}

export function GlobalSearchModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GlobalSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Listen for Ctrl+K / Cmd+K and custom button event
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    const handleCustomOpen = () => setOpen(true);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("solvedesk:open-search", handleCustomOpen);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("solvedesk:open-search", handleCustomOpen);
    };
  }, []);

  // Debounced API search
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    // the API needs 2+ characters
    if (trimmed.length < 2) return;

    let stale = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiClient.get<
          unknown,
          ApiResponseEnvelope<GlobalSearchItem[]>
        >(`/search?q=${encodeURIComponent(trimmed)}`);
        if (stale) return;
        setResults(res.data || []);
        setSelectedIndex(0);
      } catch (err) {
        if (stale) return;
        console.error("[GlobalSearch] Error:", err);
        setResults([]);
      } finally {
        if (!stale) setLoading(false);
      }
    }, 220);

    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  const changeQuery = useCallback((value: string) => {
    setQuery(value);
    if (value.trim().length < 2) {
      setResults([]);
      setLoading(false);
    }
  }, []);

  const navigateToItem = useCallback(
    (item: GlobalSearchItem) => {
      setOpen(false);
      changeQuery("");
      router.push(item.href);
    },
    [router, changeQuery]
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[selectedIndex];
      if (target) navigateToItem(target);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-xl bg-card p-0 overflow-hidden gap-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Global Quick Search</DialogTitle>
        </DialogHeader>

        {/* Search Input Bar */}
        <div className="flex items-center gap-2.5 pl-3.5 pr-11 py-3 border-b border-border">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => changeQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search courses, subjects, units, lessons, notes, formulas, or PDFs..."
            className="flex-1 bg-transparent text-xs sm:text-sm text-foreground placeholder:text-muted-foreground/60 outline-none"
          />
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
          ) : (
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-muted text-muted-foreground rounded border border-border">
              ESC
            </kbd>
          )}
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {query.trim().length < 2 ? (
            <div className="py-10 text-center text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground">
                Quick Search Everything
              </p>
              <p className="text-[11px]">
                Type to search across courses, subjects, units, lessons, notes,
                formulas and PDFs.
              </p>
            </div>
          ) : loading && results.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              Searching...
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              No matching results for &ldquo;{query}&rdquo;
            </div>
          ) : (
            results.map((item, idx) => {
              const meta = TYPE_META[item.type];
              const Icon = meta.icon;
              const isActive = idx === selectedIndex;
              return (
                <button
                  key={`${item.type}-${item.id}`}
                  type="button"
                  onClick={() => navigateToItem(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={cn(
                    "w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-3 transition-colors cursor-pointer",
                    isActive
                      ? "bg-primary/10 text-foreground"
                      : "hover:bg-muted/50 text-foreground"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-md bg-muted/60 border border-border flex items-center justify-center shrink-0">
                      <Icon className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold truncate">
                          {item.title}
                        </span>
                        <Badge
                          variant="outline"
                          className="text-[9px] font-mono h-4 px-1.5 shrink-0"
                        >
                          {meta.label}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
