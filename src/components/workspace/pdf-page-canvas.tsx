"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BASE_PAGE_WIDTH,
  MAX_ANNOTATION_TEXT,
  MAX_STROKE_POINTS,
  newAnnotationId,
  type NormalizedPoint,
  type NormalizedRect,
  type PdfAnnotationItem,
  type PdfTool,
  type TextAnnotation,
} from "./pdf-editor-types";

export interface ToolSettings {
  highlightColor: string;
  highlightThickness: number;
  textOnlyHighlight: boolean;
  penColor: string;
  penThickness: number;
  textColor: string;
  textSize: number;
}

interface PdfPageCanvasProps {
  doc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  estimate: { width: number; height: number };
  root: HTMLElement | null;
  tool: PdfTool;
  settings: ToolSettings;
  annotations: PdfAnnotationItem[];
  searchMatches: NormalizedRect[];
  activeMatch: number | null;
  onAdd: (item: PdfAnnotationItem) => void;
  // history=false for continuous edits (typing, dragging) so undo isn't flooded
  onUpdate: (item: PdfAnnotationItem, history: boolean) => void;
  onDelete: (id: string) => void;
  onSnip: (pageNumber: number, rect: NormalizedRect) => void;
}

type Box = { x0: number; y0: number; x1: number; y1: number };

const boxToRect = (b: Box): NormalizedRect => ({
  x: Math.min(b.x0, b.x1),
  y: Math.min(b.y0, b.y1),
  width: Math.abs(b.x1 - b.x0),
  height: Math.abs(b.y1 - b.y0),
});

const rectStyle = (r: NormalizedRect): React.CSSProperties => ({
  left: `${r.x * 100}%`,
  top: `${r.y * 100}%`,
  width: `${r.width * 100}%`,
  height: `${r.height * 100}%`,
});

const rectsIntersect = (a: NormalizedRect, b: NormalizedRect) =>
  a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y;

function pointNearPolyline(pt: NormalizedPoint, points: NormalizedPoint[], threshold: number): boolean {
  for (let i = 0; i < points.length; i++) {
    if (Math.hypot(pt.x - points[i].x, pt.y - points[i].y) <= threshold) return true;
    if (i === 0) continue;
    const a = points[i - 1];
    const b = points[i];
    const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    if (l2 === 0) continue;
    const t = Math.max(0, Math.min(1, ((pt.x - a.x) * (b.x - a.x) + (pt.y - a.y) * (b.y - a.y)) / l2));
    if (Math.hypot(pt.x - (a.x + t * (b.x - a.x)), pt.y - (a.y + t * (b.y - a.y))) <= threshold) return true;
  }
  return false;
}

// joins the per-word text boxes pdf.js returns into one box per line
function mergeLineRects(rects: NormalizedRect[]): NormalizedRect[] {
  const merged: NormalizedRect[] = [];
  for (const r of [...rects].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const last = merged[merged.length - 1];
    if (last && Math.abs(last.y - r.y) < Math.max(last.height, r.height) * 0.55 && r.x <= last.x + last.width + 0.025) {
      const right = Math.max(last.x + last.width, r.x + r.width);
      const bottom = Math.max(last.y + last.height, r.y + r.height);
      last.x = Math.min(last.x, r.x);
      last.y = Math.min(last.y, r.y);
      last.width = right - last.x;
      last.height = bottom - last.y;
    } else {
      merged.push({ ...r });
    }
  }
  return merged;
}

function smoothPath(points: NormalizedPoint[], width: number, height: number): string {
  const p = points.map((pt) => ({ x: pt.x * width, y: pt.y * height }));
  if (p.length === 0) return "";
  if (p.length === 1) return `M ${p[0].x} ${p[0].y} L ${p[0].x + 0.1} ${p[0].y + 0.1}`;
  let d = `M ${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i].x + p[i + 1].x) / 2;
    const my = (p[i].y + p[i + 1].y) / 2;
    d += ` Q ${p[i].x.toFixed(1)} ${p[i].y.toFixed(1)}, ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = p[p.length - 1];
  return `${d} L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
}

async function extractTextBoxes(doc: PDFDocumentProxy, pageNumber: number): Promise<NormalizedRect[]> {
  const [page, pdfjs] = await Promise.all([doc.getPage(pageNumber), import("pdfjs-dist")]);
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const boxes: NormalizedRect[] = [];
  for (const item of content.items) {
    if (!("str" in item) || !item.str.trim()) continue;
    const tx = pdfjs.Util.transform(viewport.transform, item.transform);
    const fontHeight = Math.max(8, Math.hypot(tx[2], tx[3]));
    const x = Math.max(0, Math.min(1, tx[4] / viewport.width));
    const y = Math.max(0, Math.min(1, (tx[5] - fontHeight * 0.85) / viewport.height));
    const width = Math.min(1 - x, Math.max(4, item.width) / viewport.width);
    const height = Math.min(1 - y, (fontHeight * 1.1) / viewport.height);
    if (width > 0 && height > 0) boxes.push({ x, y, width, height });
  }
  return boxes;
}

export function PdfPageCanvas({
  doc,
  pageNumber,
  scale,
  estimate,
  root,
  tool,
  settings,
  annotations,
  searchMatches,
  activeMatch,
  onAdd,
  onUpdate,
  onDelete,
  onSnip,
}: PdfPageCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [renderedScale, setRenderedScale] = useState<number | null>(null);
  const rendered = visible && renderedScale === scale;

  const [textBoxes, setTextBoxes] = useState<NormalizedRect[] | null>(null);
  const [draft, setDraft] = useState<NormalizedPoint[]>([]);
  const [box, setBox] = useState<Box | null>(null);
  const [textHighlight, setTextHighlight] = useState<NormalizedRect[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const wasEditingRef = useRef(false);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      root,
      rootMargin: "1200px 0px",
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [root]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!visible) {
      canvas.width = 0;
      canvas.height = 0;
      return;
    }

    let task: RenderTask | null = null;
    let cancelled = false;
    (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale });
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        setSize({ width: viewport.width, height: viewport.height });
        task = page.render({
          canvas,
          viewport,
          transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined,
        });
        await task.promise;
        if (!cancelled) setRenderedScale(scale);
      } catch (err) {
        if (!(err instanceof Error && err.name === "RenderingCancelledException")) {
          console.error(`Failed to render page ${pageNumber}`, err);
        }
      }
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageNumber, scale, visible]);

  // text positions are only needed for text-only highlighting, so fetch them on first use
  const needsTextBoxes = visible && tool === "highlight" && settings.textOnlyHighlight && textBoxes === null;
  useEffect(() => {
    if (!needsTextBoxes) return;
    let cancelled = false;
    extractTextBoxes(doc, pageNumber)
      .then((boxes) => !cancelled && setTextBoxes(boxes))
      .catch(() => !cancelled && setTextBoxes([]));
    return () => {
      cancelled = true;
    };
  }, [needsTextBoxes, doc, pageNumber]);

  const width = size?.width ?? estimate.width;
  const height = size?.height ?? estimate.height;
  const unit = width / BASE_PAGE_WIDTH;

  const pointFrom = (e: React.PointerEvent | React.MouseEvent): NormalizedPoint => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const eraseAt = useCallback(
    (pt: NormalizedPoint) => {
      const hit = 0.022;
      for (let i = annotations.length - 1; i >= 0; i--) {
        const item = annotations[i];
        let erase = false;
        if (item.type === "pen") erase = pointNearPolyline(pt, item.points, hit);
        else if (item.type === "highlight" && item.mode === "freehand" && item.points)
          erase = pointNearPolyline(pt, item.points, hit * 1.35);
        else if (item.type === "highlight" && item.rects)
          erase = item.rects.some(
            (r) => pt.x >= r.x - 0.008 && pt.x <= r.x + r.width + 0.008 && pt.y >= r.y - 0.008 && pt.y <= r.y + r.height + 0.008
          );
        else if (item.type === "text") {
          const w = Math.max(0.14, Math.min(0.45, item.text.length * 0.011));
          const h = Math.max(0.035, item.text.split("\n").length * 0.03);
          erase = pt.x >= item.x - 0.01 && pt.x <= item.x + w && pt.y >= item.y - 0.01 && pt.y <= item.y + h;
        }
        if (erase) {
          onDelete(item.id);
          return;
        }
      }
    },
    [annotations, onDelete]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-text-annotation]")) return;
    wasEditingRef.current = editingTextId !== null;
    if (tool === "cursor") {
      setEditingTextId(null);
      return;
    }
    if (e.button !== 0 || tool === "text") return;

    const pt = pointFrom(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrawing(true);
    if (tool === "draw" || (tool === "highlight" && !settings.textOnlyHighlight)) setDraft([pt]);
    else if (tool === "highlight" || tool === "snip") {
      setBox({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
      setTextHighlight([]);
    } else if (tool === "eraser") eraseAt(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      const pt = pointFrom(e);
      const target = annotations.find((a): a is TextAnnotation => a.id === dragging.id && a.type === "text");
      if (target) {
        // first move goes on the undo stack so the whole drag can be undone in one step
        onUpdate(
          {
            ...target,
            x: Math.max(0, Math.min(0.92, pt.x - dragging.dx)),
            y: Math.max(0, Math.min(0.95, pt.y - dragging.dy)),
          },
          !dragging.moved
        );
        if (!dragging.moved) setDragging({ ...dragging, moved: true });
      }
      return;
    }
    if (!drawing) return;
    const pt = pointFrom(e);

    if (tool === "draw" || (tool === "highlight" && !settings.textOnlyHighlight)) {
      setDraft((prev) => {
        const last = prev[prev.length - 1];
        if (prev.length >= MAX_STROKE_POINTS || (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 0.002)) return prev;
        return [...prev, pt];
      });
    } else if ((tool === "highlight" || tool === "snip") && box) {
      const next = { ...box, x1: pt.x, y1: pt.y };
      setBox(next);
      if (tool === "highlight" && textBoxes) {
        const sel = boxToRect(next);
        setTextHighlight(mergeLineRects(textBoxes.filter((tb) => rectsIntersect(tb, sel))));
      }
    } else if (tool === "eraser") eraseAt(pt);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      setDragging(null);
      return;
    }
    if (!drawing) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setDrawing(false);

    if (tool === "draw" && draft.length > 0) {
      onAdd({
        id: newAnnotationId("pen"),
        type: "pen",
        pageNumber,
        color: settings.penColor,
        thickness: settings.penThickness,
        points: draft,
      });
    } else if (tool === "highlight" && !settings.textOnlyHighlight && draft.length > 0) {
      onAdd({
        id: newAnnotationId("hl"),
        type: "highlight",
        mode: "freehand",
        pageNumber,
        color: settings.highlightColor,
        thickness: settings.highlightThickness,
        points: draft,
      });
    } else if (tool === "highlight" && textHighlight.length > 0) {
      onAdd({
        id: newAnnotationId("hl"),
        type: "highlight",
        mode: "text",
        pageNumber,
        color: settings.highlightColor,
        thickness: settings.highlightThickness,
        rects: textHighlight,
      });
    } else if (tool === "snip" && box) {
      const rect = boxToRect(box);
      if (rect.width * width >= 12 && rect.height * height >= 12) onSnip(pageNumber, rect);
    }
    setDraft([]);
    setBox(null);
    setTextHighlight([]);
  };

  const handlePointerCancel = () => {
    setDrawing(false);
    setDragging(null);
    setDraft([]);
    setBox(null);
    setTextHighlight([]);
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (tool !== "text" || (e.target as HTMLElement).closest("[data-text-annotation]")) return;
    // the first click outside an open text box only closes it; the next one places a new box
    if (wasEditingRef.current) {
      wasEditingRef.current = false;
      return;
    }
    const pt = pointFrom(e);
    const id = newAnnotationId("txt");
    onAdd({
      id,
      type: "text",
      pageNumber,
      x: Math.min(0.85, pt.x),
      y: Math.min(0.92, pt.y),
      text: "",
      color: settings.textColor,
      fontSize: settings.textSize,
    });
    setEditingTextId(id);
  };

  const finishEditing = (item: TextAnnotation) => {
    setEditingTextId(null);
    if (!item.text.trim()) onDelete(item.id);
  };

  const editable = tool !== "cursor" || editingTextId !== null;
  const cursorClass =
    tool === "draw" || tool === "highlight" || tool === "snip"
      ? "cursor-crosshair"
      : tool === "text"
        ? "cursor-text"
        : tool === "eraser"
          ? "cursor-cell"
          : undefined;
  const textItems = annotations.filter((a): a is TextAnnotation => a.type === "text");
  const liveStroke =
    draft.length > 0
      ? tool === "draw"
        ? { color: settings.penColor, width: Math.max(1, settings.penThickness * unit), opacity: 1 }
        : { color: settings.highlightColor, width: Math.max(4, settings.highlightThickness * unit), opacity: 0.42 }
      : null;

  return (
    <div
      ref={wrapperRef}
      data-page={pageNumber}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onClick={handleClick}
      className={cn("relative bg-white shadow-md rounded-sm shrink-0 select-none", cursorClass)}
      style={{ width, height, touchAction: editable ? "none" : undefined }}
    >
      <canvas ref={canvasRef} className="block rounded-sm" style={{ width, height }} />
      {!rendered && (
        <span className="absolute inset-0 flex items-center justify-center text-[11px] text-neutral-400">
          Page {pageNumber}
        </span>
      )}

      {searchMatches.length > 0 && (
        <div className="absolute inset-0 pointer-events-none">
          {searchMatches.map((m, idx) => (
            <div
              key={idx}
              style={rectStyle(m)}
              className={cn(
                "absolute rounded-[2px]",
                activeMatch === idx ? "bg-orange-500/45 ring-2 ring-orange-500" : "bg-yellow-300/45"
              )}
            />
          ))}
        </div>
      )}

      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="absolute inset-0 pointer-events-none"
      >
        {annotations.map((item) => {
          if (item.type === "highlight" && item.mode === "text" && item.rects) {
            return (
              <g key={item.id} style={{ mixBlendMode: "multiply" }}>
                {item.rects.map((r, idx) => (
                  <rect
                    key={idx}
                    x={r.x * width}
                    y={r.y * height}
                    width={Math.max(2, r.width * width)}
                    height={Math.max(4, r.height * height)}
                    rx={2}
                    fill={item.color}
                    fillOpacity={0.45}
                  />
                ))}
              </g>
            );
          }
          if (item.type === "highlight" && item.points?.length) {
            return (
              <path
                key={item.id}
                d={smoothPath(item.points, width, height)}
                fill="none"
                stroke={item.color}
                strokeWidth={Math.max(4, item.thickness * unit)}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={0.42}
                style={{ mixBlendMode: "multiply" }}
              />
            );
          }
          if (item.type === "pen" && item.points.length) {
            return (
              <path
                key={item.id}
                d={smoothPath(item.points, width, height)}
                fill="none"
                stroke={item.color}
                strokeWidth={Math.max(1, item.thickness * unit)}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          }
          return null;
        })}

        {liveStroke && (
          <path
            d={smoothPath(draft, width, height)}
            fill="none"
            stroke={liveStroke.color}
            strokeWidth={liveStroke.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={liveStroke.opacity}
            style={liveStroke.opacity < 1 ? { mixBlendMode: "multiply" } : undefined}
          />
        )}

        {textHighlight.length > 0 && (
          <g style={{ mixBlendMode: "multiply" }}>
            {textHighlight.map((r, idx) => (
              <rect
                key={idx}
                x={r.x * width}
                y={r.y * height}
                width={r.width * width}
                height={r.height * height}
                rx={2}
                fill={settings.highlightColor}
                fillOpacity={0.45}
              />
            ))}
          </g>
        )}
      </svg>

      {textItems.map((item) => {
        const isEditing = editingTextId === item.id;
        const fontSize = Math.max(10, item.fontSize * unit);
        const canEdit = tool !== "cursor" || isEditing;
        return (
          <div
            key={item.id}
            data-text-annotation="true"
            style={{ left: `${item.x * 100}%`, top: `${item.y * 100}%`, color: item.color, fontSize, lineHeight: 1.25 }}
            onPointerDown={(e) => {
              if (tool === "eraser" || tool === "cursor" || isEditing) return;
              e.stopPropagation();
              const pt = pointFrom(e);
              setDragging({ id: item.id, dx: pt.x - item.x, dy: pt.y - item.y, moved: false });
            }}
            onDoubleClick={(e) => {
              if (tool === "cursor") return;
              e.stopPropagation();
              setEditingTextId(item.id);
            }}
            className={cn(
              "absolute z-10 rounded transition-shadow",
              isEditing
                ? "ring-2 ring-primary bg-white/95 shadow-md"
                : canEdit && tool !== "eraser" && "hover:ring-1 hover:ring-primary/50 hover:bg-white/70 cursor-move",
              tool === "eraser" && "pointer-events-none"
            )}
          >
            {isEditing ? (
              <div className="flex items-start gap-1 p-1">
                <textarea
                  autoFocus
                  value={item.text}
                  maxLength={MAX_ANNOTATION_TEXT}
                  placeholder="Type text..."
                  onChange={(e) => onUpdate({ ...item, text: e.target.value }, false)}
                  onBlur={() => finishEditing(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") finishEditing(item);
                  }}
                  rows={Math.max(1, item.text.split("\n").length)}
                  style={{ color: item.color, fontSize, lineHeight: 1.25 }}
                  className="min-w-[140px] max-w-[320px] bg-transparent outline-none resize font-sans font-medium select-text"
                />
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setEditingTextId(null);
                    onDelete(item.id);
                  }}
                  className="p-0.5 rounded text-muted-foreground hover:text-destructive cursor-pointer shrink-0"
                  title="Delete text box"
                  aria-label="Delete text box"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                onClick={() => {
                  if (tool === "text") setEditingTextId(item.id);
                }}
                className="px-1 py-0.5 whitespace-pre-wrap font-sans font-medium"
              >
                {item.text || (canEdit ? "Text" : "")}
              </div>
            )}
          </div>
        );
      })}

      {box && (
        <div
          className={cn(
            "absolute pointer-events-none rounded-sm",
            tool === "snip" ? "border-2 border-primary bg-primary/15" : "border border-primary/70 bg-primary/10"
          )}
          style={rectStyle(boxToRect(box))}
        />
      )}
    </div>
  );
}
