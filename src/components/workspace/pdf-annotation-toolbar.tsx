"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Crop,
  Download,
  Eraser,
  Highlighter,
  Loader2,
  MousePointer2,
  PanelLeft,
  Pen,
  Redo2,
  Save,
  Search,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DRAW_COLORS, HIGHLIGHT_COLORS, LIGHT_DRAW_COLORS, TEXT_COLORS, type PdfTool } from "./pdf-editor-types";
import type { ToolSettings } from "./pdf-page-canvas";

export const MIN_ZOOM = 50;
export const MAX_ZOOM = 250;

interface PdfAnnotationToolbarProps {
  ready: boolean;
  pageLabel: string;
  // false hides every editing control (read-only viewer, or annotations failed to load)
  canAnnotate: boolean;
  showThumbnails: boolean;
  onToggleThumbnails: () => void;
  tool: PdfTool;
  onSelectTool: (tool: PdfTool) => void;
  settings: ToolSettings;
  onSettingsChange: (patch: Partial<ToolSettings>) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  currentPage: number;
  hasAnnotationsOnPage: boolean;
  onClearPage: () => void;
  showSnip: boolean;
  snipBusy: boolean;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  showFindBar: boolean;
  onToggleFindBar: () => void;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  exporting: boolean;
  onDownload: () => void;
}

type Menu = "highlight" | "draw" | "text";

function StrokePreview({ color, thickness, opacity = 1 }: { color: string; thickness: number; opacity?: number }) {
  return (
    <div className="w-full h-10 flex items-center justify-center rounded-md bg-muted/30 border border-border/50 px-3">
      <svg viewBox="0 0 180 36" className="w-full h-8 overflow-visible" aria-hidden>
        <path
          d="M 8 22 Q 48 4, 90 18 T 172 14"
          fill="none"
          stroke={color}
          strokeWidth={Math.max(1.5, Math.min(28, thickness))}
          strokeLinecap="round"
          strokeOpacity={opacity}
        />
      </svg>
    </div>
  );
}

function Swatch({
  color,
  selected,
  light,
  label,
  size = "w-7 h-7",
  onClick,
}: {
  color: string;
  selected: boolean;
  light: boolean;
  label: string;
  size?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={selected}
      style={{ backgroundColor: color }}
      className={cn(
        size,
        "rounded-full flex items-center justify-center transition-transform hover:scale-110 cursor-pointer border border-black/15",
        selected && "ring-2 ring-primary ring-offset-2 ring-offset-popover"
      )}
    >
      {selected && <Check className={cn("w-3.5 h-3.5 stroke-[2.5]", light ? "text-zinc-900" : "text-white")} />}
    </button>
  );
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between text-xs font-semibold">
        {label}
        <span className="font-mono text-[11px] text-muted-foreground">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary cursor-pointer h-1.5"
      />
    </label>
  );
}

export function PdfAnnotationToolbar({
  ready,
  pageLabel,
  canAnnotate,
  showThumbnails,
  onToggleThumbnails,
  tool,
  onSelectTool,
  settings,
  onSettingsChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  currentPage,
  hasAnnotationsOnPage,
  onClearPage,
  showSnip,
  snipBusy,
  zoom,
  onZoomChange,
  showFindBar,
  onToggleFindBar,
  dirty,
  saving,
  onSave,
  exporting,
  onDownload,
}: PdfAnnotationToolbarProps) {
  const [openMenu, setOpenMenu] = useState<Menu | null>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const close = (e: MouseEvent) => {
      if (!toolbarRef.current?.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [openMenu]);

  const toggleTool = (next: PdfTool) => {
    onSelectTool(tool === next ? "cursor" : next);
    setOpenMenu(null);
  };

  const pick = (next: PdfTool, patch: Partial<ToolSettings>) => {
    onSettingsChange(patch);
    onSelectTool(next);
  };

  const splitButton = (menu: Menu, icon: React.ReactNode, label: string, swatch?: string) => (
    <div
      className={cn(
        "flex items-center rounded-md border transition-colors",
        tool === menu
          ? "border-primary bg-primary/10 text-foreground"
          : "border-transparent hover:bg-muted/60"
      )}
    >
      <button
        type="button"
        disabled={!ready}
        onClick={() => toggleTool(menu)}
        className="h-7 px-1.5 flex items-center cursor-pointer disabled:opacity-40"
        title={label}
        aria-label={label}
        aria-pressed={tool === menu}
      >
        <span className="relative flex items-center justify-center">
          {icon}
          {swatch && (
            <span className="absolute -bottom-0.5 left-0 right-0 h-[2.5px] rounded-full" style={{ backgroundColor: swatch }} />
          )}
        </span>
      </button>
      <button
        type="button"
        disabled={!ready}
        onClick={() => setOpenMenu((prev) => (prev === menu ? null : menu))}
        className="h-7 px-0.5 flex items-center text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-40"
        title={`${label} options`}
        aria-label={`${label} options`}
        aria-expanded={openMenu === menu}
      >
        <ChevronDown className="w-3 h-3" />
      </button>
    </div>
  );

  const popover = "absolute left-0 top-9 w-60 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl p-3 space-y-3 z-50";

  return (
    <div
      ref={toolbarRef}
      className="relative px-2 py-1 border-b border-border bg-card/60 flex flex-wrap items-center justify-between gap-1.5 shrink-0 select-none z-20"
    >
      <div className="flex items-center gap-1 flex-wrap">
        <Button
          variant={showThumbnails ? "secondary" : "ghost"}
          size="icon-xs"
          disabled={!ready}
          onClick={onToggleThumbnails}
          title="Page thumbnails"
          aria-label="Page thumbnails"
          aria-pressed={showThumbnails}
        >
          <PanelLeft className="w-3.5 h-3.5" />
        </Button>
        <span className="text-[11px] font-mono text-muted-foreground whitespace-nowrap px-1">{pageLabel}</span>

        {canAnnotate && (
          <>
            <span className="h-4 w-px bg-border mx-0.5" />
            <Button
              variant={tool === "cursor" ? "secondary" : "ghost"}
              size="icon-xs"
              disabled={!ready}
              onClick={() => toggleTool("cursor")}
              title="Select / scroll"
              aria-label="Select / scroll"
            >
              <MousePointer2 className="w-3.5 h-3.5" />
            </Button>

            <div className="relative">
              {splitButton("highlight", <Highlighter className="w-3.5 h-3.5" />, "Highlight", settings.highlightColor)}
              {openMenu === "highlight" && (
                <div className={popover}>
                  <div className="space-y-2">
                    <div className="text-xs font-semibold">Colours</div>
                    <div className="flex items-center justify-between gap-2">
                      {HIGHLIGHT_COLORS.map((c) => (
                        <Swatch
                          key={c.value}
                          color={c.value}
                          label={c.name}
                          light
                          size="w-8 h-8"
                          selected={settings.highlightColor.toLowerCase() === c.value.toLowerCase()}
                          onClick={() => pick("highlight", { highlightColor: c.value })}
                        />
                      ))}
                    </div>
                  </div>
                  <Slider
                    label="Thickness"
                    min={6}
                    max={36}
                    step={2}
                    value={settings.highlightThickness}
                    onChange={(v) => pick("highlight", { highlightThickness: v })}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium" id="pdf-text-only-label">
                      Text only highlight
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.textOnlyHighlight}
                      aria-labelledby="pdf-text-only-label"
                      onClick={() => pick("highlight", { textOnlyHighlight: !settings.textOnlyHighlight })}
                      className={cn(
                        "w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer flex items-center",
                        settings.textOnlyHighlight ? "bg-primary justify-end" : "bg-muted-foreground/30 justify-start"
                      )}
                    >
                      <span className="w-4 h-4 rounded-full bg-background shadow-xs block" />
                    </button>
                  </div>
                  <StrokePreview color={settings.highlightColor} thickness={settings.highlightThickness} opacity={0.55} />
                </div>
              )}
            </div>

            <div className="relative">
              {splitButton("draw", <Pen className="w-3.5 h-3.5" />, "Draw", settings.penColor)}
              {openMenu === "draw" && (
                <div className={popover}>
                  <div className="space-y-2">
                    <div className="text-xs font-semibold">Colours</div>
                    <div className="grid grid-cols-6 gap-2">
                      {DRAW_COLORS.map((c) => (
                        <Swatch
                          key={c}
                          color={c}
                          label={c}
                          light={LIGHT_DRAW_COLORS.has(c)}
                          selected={settings.penColor.toLowerCase() === c.toLowerCase()}
                          onClick={() => pick("draw", { penColor: c })}
                        />
                      ))}
                    </div>
                  </div>
                  <Slider
                    label="Thickness"
                    min={1}
                    max={16}
                    step={0.5}
                    value={settings.penThickness}
                    onChange={(v) => pick("draw", { penThickness: v })}
                  />
                  <StrokePreview color={settings.penColor} thickness={settings.penThickness} />
                </div>
              )}
            </div>

            <Button
              variant={tool === "eraser" ? "secondary" : "ghost"}
              size="icon-xs"
              disabled={!ready}
              onClick={() => toggleTool("eraser")}
              title="Eraser (click or drag over a mark)"
              aria-label="Eraser"
              aria-pressed={tool === "eraser"}
            >
              <Eraser className="w-3.5 h-3.5" />
            </Button>

            <div className="relative">
              {splitButton("text", <Type className="w-3.5 h-3.5" />, "Text box")}
              {openMenu === "text" && (
                <div className={cn(popover, "w-52")}>
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold">Text colour</div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {TEXT_COLORS.map((c) => (
                        <Swatch
                          key={c}
                          color={c}
                          label={c}
                          light={false}
                          size="w-6 h-6"
                          selected={settings.textColor === c}
                          onClick={() => pick("text", { textColor: c })}
                        />
                      ))}
                    </div>
                  </div>
                  <Slider
                    label="Font size"
                    min={10}
                    max={28}
                    step={1}
                    value={settings.textSize}
                    onChange={(v) => pick("text", { textSize: v })}
                  />
                </div>
              )}
            </div>

            <Button variant="ghost" size="icon-xs" disabled={!canUndo} onClick={onUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
              <Undo2 className="w-3.5 h-3.5" />
            </Button>
            <Button variant="ghost" size="icon-xs" disabled={!canRedo} onClick={onRedo} title="Redo (Ctrl+Y)" aria-label="Redo">
              <Redo2 className="w-3.5 h-3.5" />
            </Button>
            {hasAnnotationsOnPage && (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={onClearPage}
                className="text-muted-foreground hover:text-destructive"
                title={`Clear annotations on page ${currentPage}`}
                aria-label={`Clear annotations on page ${currentPage}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </>
        )}

        {showSnip && (
          <Button
            variant={tool === "snip" ? "default" : "outline"}
            size="xs"
            className="gap-1.5 text-xs ml-0.5"
            disabled={!ready || snipBusy}
            onClick={() => toggleTool("snip")}
            title="Drag a box on the PDF to add it to your notes"
          >
            {snipBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crop className="w-3.5 h-3.5" />}
            {snipBusy ? "Saving..." : tool === "snip" ? "Drag on a page" : "Snip"}
          </Button>
        )}
      </div>

      <div className="flex items-center gap-1">
        <div className="flex items-center border border-border rounded-md bg-background">
          <Button
            variant="ghost"
            size="icon-xs"
            title="Zoom out"
            aria-label="Zoom out"
            disabled={!ready || zoom <= MIN_ZOOM}
            onClick={() => onZoomChange(Math.max(MIN_ZOOM, zoom - 10))}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </Button>
          <span className="text-[10px] font-mono text-muted-foreground w-9 text-center">{zoom}%</span>
          <Button
            variant="ghost"
            size="icon-xs"
            title="Zoom in"
            aria-label="Zoom in"
            disabled={!ready || zoom >= MAX_ZOOM}
            onClick={() => onZoomChange(Math.min(MAX_ZOOM, zoom + 10))}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </Button>
        </div>
        <Button
          variant={showFindBar ? "secondary" : "ghost"}
          size="icon-xs"
          disabled={!ready}
          onClick={onToggleFindBar}
          title="Find in PDF (Ctrl+F)"
          aria-label="Find in PDF"
          aria-pressed={showFindBar}
        >
          <Search className="w-3.5 h-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          disabled={!ready || exporting}
          onClick={onDownload}
          title="Download PDF with annotations"
          aria-label="Download PDF with annotations"
        >
          {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
        </Button>
        {canAnnotate && (
          <Button
            variant={dirty ? "default" : "outline"}
            size="xs"
            className="gap-1 text-xs"
            disabled={!dirty || saving}
            onClick={onSave}
            title={dirty ? "Save annotations (unsaved changes)" : "All annotations saved"}
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? "Saving..." : dirty ? "Save*" : "Saved"}
          </Button>
        )}
      </div>
    </div>
  );
}
