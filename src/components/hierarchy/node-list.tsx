"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";

export interface NodeItem {
  id: string;
  href: string;
  title: string;
  subtitle?: string;
  meta?: React.ReactNode;
}

interface NodeListProps {
  items: NodeItem[];
  onEdit?: (id: string) => void;
  editTitle?: string;
  onDelete?: (id: string) => void;
  onMove?: (id: string, direction: -1 | 1) => void;
  moving?: boolean;
  empty: {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    description: string;
    action?: React.ReactNode;
  };
}

export function NodeList({ items, onEdit, editTitle = "Rename", onDelete, onMove, moving, empty }: NodeListProps) {
  if (items.length === 0) {
    return <EmptyState icon={empty.icon} title={empty.title} description={empty.description} action={empty.action} />;
  }

  return (
    <ul className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
      {items.map((item, index) => (
        <li key={item.id} className="group flex items-center gap-2 px-3 sm:px-4 py-3 hover:bg-muted/40 transition-colors">
          <Link href={item.href} className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{item.title}</p>
            {item.subtitle && <p className="text-[11px] text-muted-foreground truncate">{item.subtitle}</p>}
          </Link>
          {item.meta && <div className="shrink-0">{item.meta}</div>}

          <div className="flex items-center gap-0.5 shrink-0">
            {onMove && (
              <>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  title="Move up"
                  disabled={moving || index === 0}
                  onClick={() => onMove(item.id, -1)}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  title="Move down"
                  disabled={moving || index === items.length - 1}
                  onClick={() => onMove(item.id, 1)}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </Button>
              </>
            )}
            {onEdit && (
              <Button variant="ghost" size="icon-xs" title={editTitle} onClick={() => onEdit(item.id)}>
                <Pencil className="w-3.5 h-3.5" />
              </Button>
            )}
            {onDelete && (
              <Button
                variant="ghost"
                size="icon-xs"
                title="Delete"
                className="hover:text-destructive"
                onClick={() => onDelete(item.id)}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
            <ChevronRight className="w-4 h-4 text-muted-foreground/60 hidden sm:block" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function moveId(ids: string[], id: string, direction: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
