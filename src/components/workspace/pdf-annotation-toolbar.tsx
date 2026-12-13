"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ZoomIn,
  ZoomOut,
  Highlighter,
  Pen,
  Eraser,
  Type,
  Undo2,
  Redo2,
  Crop,
  Upload,
  Loader2,
  Search,
  RotateCw,
  Download,
  Save,
  Printer,
  PanelLeft,
  MousePointer2,
  Check,
  Maximize2,
  Info,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  DRAW_COLORS,
  HIGHLIGHT_COLORS,
  TEXT_COLORS,
  type PdfTool,
} from "./pdf-editor-types";

interface PdfAnnotationToolbarProps {
  hasPdf: boolean;
  showThumbnails: boolean;
  onToggleThumbnails: () => void;
  activeTool: PdfTool;
  onSelectTool: (tool: PdfTool) => void;
  // Highlight settings
  highlightColor: string;
  onHighlightColorChange: (color: string) => void;
  highlightThickness: number;
  onHighlightThicknessChange: (val: number) => void;
  textOnlyHighlight: boolean;
  onTextOnlyHighlightChange: (val: boolean) => void;
  // Draw / Pen settings
  penColor: string;
  onPenColorChange: (color: string) => void;
  penThickness: number;
  onPenThicknessChange: (val: number) => void;
  // Text tool settings
  textColor: string;
  onTextColorChange: (color: string) => void;
  textSize: number;
  onTextSizeChange: (val: number) => void;
  // History & clearing
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClearPage: () => void;
  hasAnnotationsOnPage: boolean;
  // Navigation & Zoom & View
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onFitWidth: () => void;
  onRotatePage: () => void;
  // Find
  showFindBar: boolean;
  onToggleFindBar: () => void;
  // Snip & Persistence & File actions
  uploadingSnip: boolean;
  uploadingPdf: boolean;
  savingAnnotations: boolean;
  hasUnsavedAnnotations: boolean;
  exportingPdf: boolean;
  onSaveAnnotations: () => void;
  onSaveFlattenedPdf: () => void;
  onDownloadEditedPdf: () => void;
  onPrintPdf: () => void;
  onUploadClick: () => void;
}

function StrokePreview({
  color,
  thickness,
  opacity = 1,
}: {
  color: string;
  thickness: number;
  opacity?: number;
}) {
  return (
    <div className="w-full h-11 flex items-center justify-center rounded-md bg-muted/30 border border-border/50 px-3">
      <svg viewBox="0 0 180 36" className="w-full h-8 overflow-visible">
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

export function PdfAnnotationToolbar({
  hasPdf,
  showThumbnails,
  onToggleThumbnails,
  activeTool,
  onSelectTool,
  highlightColor,
  onHighlightColorChange,
  highlightThickness,
  onHighlightThicknessChange,
  textOnlyHighlight,
  onTextOnlyHighlightChange,
  penColor,
  onPenColorChange,
  penThickness,
  onPenThicknessChange,
  textColor,
  onTextColorChange,
  textSize,
  onTextSizeChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClearPage,
  hasAnnotationsOnPage,
  currentPage,
  totalPages,
  onPageChange,
  zoom,
  onZoomChange,
  onFitWidth,
  onRotatePage,
  showFindBar,
  onToggleFindBar,
  uploadingSnip,
  uploadingPdf,
  savingAnnotations,
  hasUnsavedAnnotations,
  exportingPdf,
  onSaveAnnotations,
  onSaveFlattenedPdf,
  onDownloadEditedPdf,
  onPrintPdf,
  onUploadClick,
}: PdfAnnotationToolbarProps) {
  const [openMenu, setOpenMenu] = useState<"highlight" | "draw" | "text" | null>(
    null
  );
  const [isEditingPage, setIsEditingPage] = useState(false);
  const [pageDraft, setPageDraft] = useState(String(currentPage));
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        toolbarRef.current &&
        !toolbarRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [openMenu]);

  const commitPageInput = () => {
    setIsEditingPage(false);
    const parsed = parseInt(pageDraft, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= totalPages) {
      onPageChange(parsed);
    } else {
      setPageDraft(String(currentPage));
    }
  };

  return (
    <div
      ref={toolbarRef}
      className="relative border-b border-border bg-card/85 backdrop-blur-xs px-2 sm:px-3 py-1.5 flex flex-wrap items-center justify-between gap-1.5 shrink-0 select-none z-20"
    >
      {/* Left Group: Sidebar + Edge Editing Tools */}
      <div className="flex items-center gap-1 flex-wrap">
        {/* Thumbnails Sidebar Toggle */}
        <Button
          type="button"
          variant={showThumbnails ? "secondary" : "ghost"}
          size="xs"
          disabled={!hasPdf}
          onClick={onToggleThumbnails}
          className="h-7 w-7 p-0 cursor-pointer"
          title="Toggle Page Thumbnails"
        >
          <PanelLeft className="w-3.5 h-3.5" />
        </Button>

        <span className="h-4 w-px bg-border mx-0.5 hidden sm:inline-block" />

        {/* Pointer / Scroll / Select */}
        <Button
          type="button"
          variant={activeTool === "cursor" ? "secondary" : "ghost"}
          size="xs"
          disabled={!hasPdf}
          onClick={() => {
            onSelectTool("cursor");
            setOpenMenu(null);
          }}
          className="h-7 w-7 p-0 cursor-pointer"
          title="Select / Pan Mode"
        >
          <MousePointer2 className="w-3.5 h-3.5" />
        </Button>

        {/* Highlight Split Button + Edge Popover */}
        <div className="relative flex items-center">
          <div
            className={cn(
              "flex items-center rounded-md border transition-colors",
              activeTool === "highlight"
                ? "border-primary bg-primary/10 text-foreground"
                : "border-transparent hover:bg-muted/60"
            )}
          >
            <button
              type="button"
              disabled={!hasPdf}
              onClick={() => {
                onSelectTool(
                  activeTool === "highlight" ? "cursor" : "highlight"
                );
                setOpenMenu(null);
              }}
              className="h-7 px-1.5 flex items-center gap-1 text-xs font-medium cursor-pointer disabled:opacity-40"
              title="Highlight"
            >
              <span className="relative flex items-center justify-center">
                <Highlighter className="w-3.5 h-3.5" />
                <span
                  className="absolute -bottom-0.5 left-0 right-0 h-[2.5px] rounded-full"
                  style={{ backgroundColor: highlightColor }}
                />
              </span>
            </button>
            <button
              type="button"
              disabled={!hasPdf}
              onClick={() =>
                setOpenMenu((prev) =>
                  prev === "highlight" ? null : "highlight"
                )
              }
              className="h-7 px-1 flex items-center text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-40"
              title="Highlighter options (color, thickness, text-only)"
            >
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>

          {openMenu === "highlight" && (
            <div className="absolute left-0 top-9 w-64 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl p-3.5 space-y-3.5 z-50">
              <div className="space-y-2">
                <div className="text-xs font-semibold">Colors</div>
                <div className="flex items-center justify-between gap-2">
                  {HIGHLIGHT_COLORS.map((c) => {
                    const isSelected =
                      highlightColor.toLowerCase() === c.value.toLowerCase();
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => {
                          onHighlightColorChange(c.value);
                          onSelectTool("highlight");
                        }}
                        title={c.name}
                        style={{ backgroundColor: c.value }}
                        className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center transition-transform hover:scale-110 cursor-pointer border",
                          isSelected
                            ? "ring-2 ring-primary ring-offset-2 ring-offset-popover border-black/20"
                            : "border-black/15"
                        )}
                      >
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-zinc-900 stroke-[2.5]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span>Thickness</span>
                  <span
                    title="Controls freehand highlighter stroke width"
                    className="text-muted-foreground"
                  >
                    <Info className="w-3 h-3" />
                  </span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={36}
                  step={2}
                  value={highlightThickness}
                  onChange={(e) => {
                    onHighlightThicknessChange(Number(e.target.value));
                    onSelectTool("highlight");
                  }}
                  className="w-full accent-primary cursor-pointer h-1.5"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>Thin</span>
                  <span>Thick</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <span className="text-xs font-medium">Text only highlight</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={textOnlyHighlight}
                  onClick={() => {
                    onTextOnlyHighlightChange(!textOnlyHighlight);
                    onSelectTool("highlight");
                  }}
                  className={cn(
                    "w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer flex items-center",
                    textOnlyHighlight
                      ? "bg-primary justify-end"
                      : "bg-muted-foreground/30 justify-start"
                  )}
                >
                  <span className="w-4 h-4 rounded-full bg-background shadow-xs block" />
                </button>
              </div>

              <StrokePreview
                color={highlightColor}
                thickness={highlightThickness}
                opacity={0.55}
              />
            </div>
          )}
        </div>

        {/* Draw (Pen) Split Button + Edge Popover */}
        <div className="relative flex items-center">
          <div
            className={cn(
              "flex items-center rounded-md border transition-colors",
              activeTool === "draw"
                ? "border-primary bg-primary/10 text-foreground"
                : "border-transparent hover:bg-muted/60"
            )}
          >
            <button
              type="button"
              disabled={!hasPdf}
              onClick={() => {
                onSelectTool(activeTool === "draw" ? "cursor" : "draw");
                setOpenMenu(null);
              }}
              className="h-7 px-2 flex items-center gap-1.5 text-xs font-medium cursor-pointer disabled:opacity-40"
              title="Draw with Pen"
            >
              <span className="relative flex items-center justify-center">
                <Pen className="w-3.5 h-3.5" />
                <span
                  className="absolute -bottom-0.5 left-0 right-0 h-[2.5px] rounded-full"
                  style={{ backgroundColor: penColor }}
                />
              </span>
              <span className="hidden xl:inline">Draw</span>
            </button>
            <button
              type="button"
              disabled={!hasPdf}
              onClick={() =>
                setOpenMenu((prev) => (prev === "draw" ? null : "draw"))
              }
              className="h-7 px-1 flex items-center text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-40"
              title="Pen colors & thickness"
            >
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>

          {openMenu === "draw" && (
            <div className="absolute left-0 top-9 w-64 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl p-3.5 space-y-3.5 z-50">
              <div className="space-y-2">
                <div className="text-xs font-semibold">Colors</div>
                <div className="grid grid-cols-6 gap-2">
                  {DRAW_COLORS.map((c) => {
                    const isSelected =
                      penColor.toLowerCase() === c.toLowerCase();
                    const isLight =
                      c === "#FFFFFF" ||
                      c === "#FDE047" ||
                      c === "#FEF08A" ||
                      c === "#FDE2D2" ||
                      c === "#D4D4D8";
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          onPenColorChange(c);
                          onSelectTool("draw");
                        }}
                        style={{ backgroundColor: c }}
                        className={cn(
                          "w-7 h-7 rounded-full flex items-center justify-center transition-transform hover:scale-110 cursor-pointer border",
                          isSelected
                            ? "ring-2 ring-primary ring-offset-2 ring-offset-popover border-black/25"
                            : "border-border"
                        )}
                      >
                        {isSelected && (
                          <Check
                            className={cn(
                              "w-3.5 h-3.5 stroke-[2.5]",
                              isLight ? "text-zinc-900" : "text-white"
                            )}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold">Thickness</div>
                <input
                  type="range"
                  min={1}
                  max={16}
                  step={0.5}
                  value={penThickness}
                  onChange={(e) => {
                    onPenThicknessChange(Number(e.target.value));
                    onSelectTool("draw");
                  }}
                  className="w-full accent-primary cursor-pointer h-1.5"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>Thin</span>
                  <span>Thick</span>
                </div>
              </div>

              <StrokePreview color={penColor} thickness={penThickness} />
            </div>
          )}
        </div>

        {/* Eraser */}
        <Button
          type="button"
          variant={activeTool === "eraser" ? "secondary" : "ghost"}
          size="xs"
          disabled={!hasPdf}
          onClick={() => {
            onSelectTool(activeTool === "eraser" ? "cursor" : "eraser");
            setOpenMenu(null);
          }}
          className={cn(
            "h-7 w-7 p-0 cursor-pointer",
            activeTool === "eraser" && "ring-1 ring-primary/50"
          )}
          title="Erase annotations (click or drag over strokes/text)"
        >
          <Eraser className="w-3.5 h-3.5" />
        </Button>

        {/* Add Text [T] Split Button */}
        <div className="relative flex items-center">
          <div
            className={cn(
              "flex items-center rounded-md border transition-colors",
              activeTool === "text"
                ? "border-primary bg-primary/10 text-foreground"
                : "border-transparent hover:bg-muted/60"
            )}
          >
            <button
              type="button"
              disabled={!hasPdf}
              onClick={() => {
                onSelectTool(activeTool === "text" ? "cursor" : "text");
                setOpenMenu(null);
              }}
              className="h-7 px-1.5 flex items-center gap-1 text-xs font-medium cursor-pointer disabled:opacity-40"
              title="Add Text Box"
            >
              <Type className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!hasPdf}
              onClick={() =>
                setOpenMenu((prev) => (prev === "text" ? null : "text"))
              }
              className="h-7 px-0.5 flex items-center text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-40"
              title="Text color & size"
            >
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>

          {openMenu === "text" && (
            <div className="absolute left-0 top-9 w-52 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl p-3 space-y-3 z-50">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold">Text Color</div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {TEXT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        onTextColorChange(c);
                        onSelectTool("text");
                      }}
                      style={{ backgroundColor: c }}
                      className={cn(
                        "w-6 h-6 rounded-full flex items-center justify-center cursor-pointer border border-border",
                        textColor === c &&
                          "ring-2 ring-primary ring-offset-2 ring-offset-popover"
                      )}
                    >
                      {textColor === c && (
                        <Check className="w-3 h-3 text-white" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Font Size</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {textSize}px
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={28}
                  step={1}
                  value={textSize}
                  onChange={(e) => {
                    onTextSizeChange(Number(e.target.value));
                    onSelectTool("text");
                  }}
                  className="w-full accent-primary cursor-pointer h-1.5"
                />
              </div>
            </div>
          )}
        </div>

        {/* Undo / Redo / Clear Page */}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={!hasPdf || !canUndo}
          onClick={onUndo}
          className="h-7 w-7 p-0 cursor-pointer"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={!hasPdf || !canRedo}
          onClick={onRedo}
          className="h-7 w-7 p-0 cursor-pointer"
          title="Redo (Ctrl+Y)"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </Button>
        {hasAnnotationsOnPage && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={!hasPdf}
            onClick={onClearPage}
            className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive cursor-pointer"
            title={`Clear annotations on page ${currentPage}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        )}

        <span className="h-4 w-px bg-border mx-0.5 hidden sm:inline-block" />

        {/* SolveDesk Question Snip */}
        {hasPdf && (
          <Button
            type="button"
            variant={activeTool === "snip" ? "default" : "outline"}
            size="xs"
            onClick={() => {
              onSelectTool(activeTool === "snip" ? "cursor" : "snip");
              setOpenMenu(null);
            }}
            disabled={uploadingSnip}
            className={cn(
              "gap-1 text-xs h-7 px-2 cursor-pointer",
              activeTool === "snip" && "animate-pulse"
            )}
            title="Snip a region from the PDF into your solution notes"
          >
            {uploadingSnip ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Crop className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">
              {uploadingSnip
                ? "Uploading..."
                : activeTool === "snip"
                ? "Drag Box..."
                : "Snip"}
            </span>
          </Button>
        )}
      </div>

      {/* Center Group: Zoom, Page Input, Rotate */}
      <div className="flex items-center gap-1.5">
        {/* Zoom Controls */}
        <div className="flex items-center border border-border rounded-md px-0.5 bg-background h-7">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => onZoomChange(Math.max(50, zoom - 15))}
            disabled={!hasPdf}
            className="h-6 w-6 p-0 cursor-pointer"
            title="Zoom out"
          >
            <ZoomOut className="w-3 h-3" />
          </Button>
          <span className="text-[10px] px-1 font-mono text-muted-foreground min-w-[36px] text-center">
            {zoom}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => onZoomChange(Math.min(200, zoom + 15))}
            disabled={!hasPdf}
            className="h-6 w-6 p-0 cursor-pointer"
            title="Zoom in"
          >
            <ZoomIn className="w-3 h-3" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onFitWidth}
            disabled={!hasPdf}
            className="h-6 w-6 p-0 cursor-pointer hidden sm:inline-flex"
            title="Fit to width"
          >
            <Maximize2 className="w-3 h-3" />
          </Button>
        </div>

        {/* Page Navigation & Input */}
        <div className="flex items-center border border-border rounded-md px-0.5 bg-background h-7 gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage <= 1 || !hasPdf}
            className="h-6 w-6 p-0 cursor-pointer"
            title="Previous page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>
          <input
            type="text"
            inputMode="numeric"
            value={isEditingPage ? pageDraft : String(currentPage)}
            disabled={!hasPdf}
            onFocus={() => {
              setPageDraft(String(currentPage));
              setIsEditingPage(true);
            }}
            onChange={(e) => setPageDraft(e.target.value)}
            onBlur={commitPageInput}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitPageInput();
                (e.currentTarget as HTMLInputElement).blur();
              } else if (e.key === "Escape") {
                setIsEditingPage(false);
                (e.currentTarget as HTMLInputElement).blur();
              }
            }}
            aria-label="Current page number"
            className="w-7 h-5 text-center text-[11px] font-mono bg-muted/40 border border-border/60 rounded outline-none focus:border-primary"
          />
          <span className="text-[11px] pr-1 font-mono text-muted-foreground">
            / {hasPdf ? totalPages : 1}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage >= totalPages || !hasPdf}
            className="h-6 w-6 p-0 cursor-pointer"
            title="Next page"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>

        {/* Rotate Page */}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={!hasPdf}
          onClick={onRotatePage}
          className="h-7 w-7 p-0 cursor-pointer"
          title="Rotate current page 90° clockwise"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Right Group: Find, Save/Download, Print, Upload */}
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant={showFindBar ? "secondary" : "ghost"}
          size="xs"
          disabled={!hasPdf}
          onClick={onToggleFindBar}
          className="h-7 w-7 p-0 cursor-pointer"
          title="Find in PDF (Ctrl+F)"
        >
          <Search className="w-3.5 h-3.5" />
        </Button>

        {hasPdf && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant={hasUnsavedAnnotations ? "default" : "outline"}
                  size="xs"
                  disabled={savingAnnotations || exportingPdf}
                  className="h-7 px-2 gap-1 text-xs cursor-pointer"
                  title="Save annotations or download edited PDF"
                />
              }
            >
              {savingAnnotations || exportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {savingAnnotations
                  ? "Saving..."
                  : exportingPdf
                  ? "Exporting..."
                  : hasUnsavedAnnotations
                  ? "Save*"
                  : "Save"}
              </span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem
                onClick={onSaveAnnotations}
                className="text-xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Editable Markup</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={onSaveFlattenedPdf}
                className="text-xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Flatten &amp; Save to Paper PDF</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={onDownloadEditedPdf}
                className="text-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Edited PDF (.pdf)</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={onPrintPdf}
                className="text-xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Document</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={onUploadClick}
          disabled={uploadingPdf}
          className="gap-1 text-xs h-7 px-2 cursor-pointer"
          title="Upload or replace PYQ PDF from your computer"
        >
          {uploadingPdf ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          <span className="hidden lg:inline">
            {uploadingPdf ? "Syncing..." : hasPdf ? "Replace" : "Upload PDF"}
          </span>
        </Button>
      </div>
    </div>
  );
}
