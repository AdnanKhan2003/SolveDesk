"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  HighlightAnnotation,
  NormalizedPoint,
  NormalizedRect,
  PdfAnnotationItem,
  PdfTool,
  PenAnnotation,
  TextAnnotation,
} from "./pdf-editor-types";

export interface PageTextBox {
  str: string;
  rect: NormalizedRect; // normalized in 0°-user-rotation page space
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  userRotation: number; // 0 | 90 | 180 | 270
  activeTool: PdfTool;
  highlightColor: string;
  highlightThickness: number;
  textOnlyHighlight: boolean;
  penColor: string;
  penThickness: number;
  textColor: string;
  textSize: number;
  annotations: PdfAnnotationItem[];
  searchMatches: NormalizedRect[];
  activeSearchMatchIndex: number | null; // index within this page's searchMatches
  registerPageRef: (page: number, el: HTMLDivElement | null) => void;
  onAddAnnotation: (item: PdfAnnotationItem) => void;
  onUpdateAnnotation: (item: PdfAnnotationItem) => void;
  onDeleteAnnotation: (id: string) => void;
  onSnipDone: (blob: Blob, pageNumber: number) => void;
}

/**
 * Converts normalized point between 0°-base page space and userRotation display space.
 */
function baseToDisplayPoint(
  pt: NormalizedPoint,
  userRotation: number
): NormalizedPoint {
  const rot = ((userRotation % 360) + 360) % 360;
  if (rot === 90) return { x: 1 - pt.y, y: pt.x };
  if (rot === 180) return { x: 1 - pt.x, y: 1 - pt.y };
  if (rot === 270) return { x: pt.y, y: 1 - pt.x };
  return pt;
}

function displayToBasePoint(
  pt: NormalizedPoint,
  userRotation: number
): NormalizedPoint {
  const rot = ((userRotation % 360) + 360) % 360;
  if (rot === 90) return { x: pt.y, y: 1 - pt.x };
  if (rot === 180) return { x: 1 - pt.x, y: 1 - pt.y };
  if (rot === 270) return { x: 1 - pt.y, y: pt.x };
  return pt;
}

function baseToDisplayRect(
  rect: NormalizedRect,
  userRotation: number
): NormalizedRect {
  const p1 = baseToDisplayPoint({ x: rect.x, y: rect.y }, userRotation);
  const p2 = baseToDisplayPoint(
    { x: rect.x + rect.width, y: rect.y + rect.height },
    userRotation
  );
  return {
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    width: Math.abs(p2.x - p1.x),
    height: Math.abs(p2.y - p1.y),
  };
}

function displayToBaseRect(
  rect: NormalizedRect,
  userRotation: number
): NormalizedRect {
  const p1 = displayToBasePoint({ x: rect.x, y: rect.y }, userRotation);
  const p2 = displayToBasePoint(
    { x: rect.x + rect.width, y: rect.y + rect.height },
    userRotation
  );
  return {
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    width: Math.abs(p2.x - p1.x),
    height: Math.abs(p2.y - p1.y),
  };
}

function rectsIntersect(a: NormalizedRect, b: NormalizedRect): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

function pointNearPolyline(
  pt: NormalizedPoint,
  points: NormalizedPoint[],
  threshold: number
): boolean {
  for (let i = 0; i < points.length; i++) {
    const dx = pt.x - points[i].x;
    const dy = pt.y - points[i].y;
    if (Math.hypot(dx, dy) <= threshold) return true;
    if (i > 0) {
      const a = points[i - 1];
      const b = points[i];
      const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
      if (l2 > 0) {
        const t = Math.max(
          0,
          Math.min(1, ((pt.x - a.x) * (b.x - a.x) + (pt.y - a.y) * (b.y - a.y)) / l2)
        );
        const projX = a.x + t * (b.x - a.x);
        const projY = a.y + t * (b.y - a.y);
        if (Math.hypot(pt.x - projX, pt.y - projY) <= threshold) return true;
      }
    }
  }
  return false;
}

function mergeLineRects(rects: NormalizedRect[]): NormalizedRect[] {
  if (rects.length === 0) return [];
  const sorted = [...rects].sort((a, b) => a.y - b.y || a.x - b.x);
  const merged: NormalizedRect[] = [];

  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (
      last &&
      Math.abs(last.y - r.y) < Math.max(last.height, r.height) * 0.55 &&
      r.x <= last.x + last.width + 0.025
    ) {
      const nextRight = Math.max(last.x + last.width, r.x + r.width);
      const nextBottom = Math.max(last.y + last.height, r.y + r.height);
      last.x = Math.min(last.x, r.x);
      last.y = Math.min(last.y, r.y);
      last.width = nextRight - last.x;
      last.height = nextBottom - last.y;
    } else {
      merged.push({ ...r });
    }
  }
  return merged;
}

function buildSvgSmoothPath(
  points: NormalizedPoint[],
  width: number,
  height: number,
  userRotation: number
): string {
  if (points.length === 0) return "";
  const disp = points.map((p) => {
    const d = baseToDisplayPoint(p, userRotation);
    return { x: d.x * width, y: d.y * height };
  });
  if (disp.length === 1) {
    return `M ${disp[0].x} ${disp[0].y} L ${disp[0].x + 0.1} ${disp[0].y + 0.1}`;
  }
  let d = `M ${disp[0].x.toFixed(1)} ${disp[0].y.toFixed(1)}`;
  for (let i = 1; i < disp.length - 1; i++) {
    const midX = (disp[i].x + disp[i + 1].x) / 2;
    const midY = (disp[i].y + disp[i + 1].y) / 2;
    d += ` Q ${disp[i].x.toFixed(1)} ${disp[i].y.toFixed(1)}, ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = disp[disp.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  zoom,
  userRotation,
  activeTool,
  highlightColor,
  highlightThickness,
  textOnlyHighlight,
  penColor,
  penThickness,
  textColor,
  textSize,
  annotations,
  searchMatches,
  activeSearchMatchIndex,
  registerPageRef,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onSnipDone,
}: PdfPageCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [dimensions, setDimensions] = useState<{ width: number; height: number }>(
    {
      width: Math.round(612 * (zoom / 100)),
      height: Math.round(792 * (zoom / 100)),
    }
  );
  const [textBoxes, setTextBoxes] = useState<PageTextBox[]>([]);

  // Active drawing / selection state
  const [draftPoints, setDraftPoints] = useState<NormalizedPoint[]>([]);
  const [textHighlightRects, setTextHighlightRects] = useState<NormalizedRect[]>(
    []
  );
  const [selectionBox, setSelectionBox] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [isPointerActive, setIsPointerActive] = useState(false);

  // Text annotation editing & dragging
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const wasEditingOnPointerDownRef = useRef(false);
  const [draggingText, setDraggingText] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  useEffect(() => {
    if (!editingTextId) return;
    const raf = requestAnimationFrame(() => {
      if (textareaRef.current && document.activeElement !== textareaRef.current) {
        textareaRef.current.focus();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [editingTextId]);

  const setRefs = useCallback(
    (el: HTMLDivElement | null) => {
      wrapperRef.current = el;
      registerPageRef(pageNumber, el);
    },
    [pageNumber, registerPageRef]
  );

  // Render PDF page + extract normalized text item bounding boxes for text-only highlight
  useEffect(() => {
    let activeRenderTask: { cancel: () => void; promise: Promise<void> } | null =
      null;
    let isCurrent = true;

    async function renderPage() {
      if (!canvasRef.current) return;
      try {
        const [page, pdfjsLib] = await Promise.all([
          pdfDoc.getPage(pageNumber),
          import("pdfjs-dist"),
        ]);
        if (!isCurrent || !canvasRef.current) return;

        const targetRotation = (page.rotate + userRotation) % 360;
        const scale = zoom / 100;
        const viewport = page.getViewport({
          scale,
          rotation: targetRotation,
        });
        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");
        if (!context) return;

        const outputScale = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        setDimensions({
          width: Math.floor(viewport.width),
          height: Math.floor(viewport.height),
        });

        const transform =
          outputScale !== 1
            ? [outputScale, 0, 0, outputScale, 0, 0]
            : undefined;

        activeRenderTask = page.render({
          canvasContext: context,
          canvas,
          transform,
          viewport,
        });
        await activeRenderTask.promise;

        // Extract base-space text boxes for Text-only Highlight
        const baseViewport = page.getViewport({
          scale: 1,
          rotation: page.rotate,
        });
        const textContent = await page.getTextContent();
        if (!isCurrent) return;

        const boxes: PageTextBox[] = [];
        for (const rawItem of textContent.items) {
          if (!("str" in rawItem) || !rawItem.str.trim()) continue;
          const tx = pdfjsLib.Util.transform(
            baseViewport.transform,
            rawItem.transform
          );
          const fontHeight = Math.max(8, Math.hypot(tx[2], tx[3]));
          const itemWidth = Math.max(4, rawItem.width);
          const x = Math.max(0, Math.min(1, tx[4] / baseViewport.width));
          const y = Math.max(
            0,
            Math.min(1, (tx[5] - fontHeight * 0.85) / baseViewport.height)
          );
          const w = Math.min(1 - x, itemWidth / baseViewport.width);
          const h = Math.min(1 - y, (fontHeight * 1.1) / baseViewport.height);
          if (w > 0 && h > 0) {
            boxes.push({
              str: rawItem.str,
              rect: { x, y, width: w, height: h },
            });
          }
        }
        setTextBoxes(boxes);
      } catch (err: unknown) {
        if (
          err instanceof Error &&
          err.name !== "RenderingCancelledException"
        ) {
          console.error(`PDF render error on page ${pageNumber}:`, err);
        }
      }
    }

    renderPage();

    return () => {
      isCurrent = false;
      if (activeRenderTask) {
        activeRenderTask.cancel();
      }
    };
  }, [pdfDoc, pageNumber, zoom, userRotation]);

  const getNormalizedPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return { disp: { x: 0, y: 0 }, base: { x: 0, y: 0 }, pxX: 0, pxY: 0 };
    }
    const pxX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const pxY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    const disp = { x: pxX / rect.width, y: pxY / rect.height };
    const base = displayToBasePoint(disp, userRotation);
    return { disp, base, pxX, pxY };
  };

  const eraseAtBasePoint = useCallback(
    (basePt: NormalizedPoint) => {
      const hitThreshold = 0.022;
      for (let i = annotations.length - 1; i >= 0; i--) {
        const item = annotations[i];
        if (item.type === "pen" && pointNearPolyline(basePt, item.points, hitThreshold)) {
          onDeleteAnnotation(item.id);
          return;
        }
        if (item.type === "highlight") {
          if (
            item.mode === "freehand" &&
            item.points &&
            pointNearPolyline(basePt, item.points, hitThreshold * 1.35)
          ) {
            onDeleteAnnotation(item.id);
            return;
          }
          if (item.mode === "text" && item.rects) {
            const hit = item.rects.some(
              (r) =>
                basePt.x >= r.x - 0.008 &&
                basePt.x <= r.x + r.width + 0.008 &&
                basePt.y >= r.y - 0.008 &&
                basePt.y <= r.y + r.height + 0.008
            );
            if (hit) {
              onDeleteAnnotation(item.id);
              return;
            }
          }
        }
        if (item.type === "text") {
          const boxW = Math.max(0.14, Math.min(0.45, item.text.length * 0.011));
          const boxH = Math.max(0.035, item.text.split("\n").length * 0.03);
          if (
            basePt.x >= item.x - 0.01 &&
            basePt.x <= item.x + boxW &&
            basePt.y >= item.y - 0.01 &&
            basePt.y <= item.y + boxH
          ) {
            onDeleteAnnotation(item.id);
            return;
          }
        }
      }
    },
    [annotations, onDeleteAnnotation]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Let active text editor handle its own input clicks
    if ((e.target as HTMLElement).closest("[data-text-annotation]")) {
      return;
    }

    wasEditingOnPointerDownRef.current = editingTextId !== null;

    if (activeTool === "cursor") {
      setEditingTextId(null);
      return;
    }

    if (e.button !== 0) return;

    if (activeTool === "text") {
      // Text box creation happens in handlePageClick after mousedown/blur finishes
      return;
    }

    const { base, pxX, pxY } = getNormalizedPointer(e);

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsPointerActive(true);

    if (activeTool === "draw") {
      setDraftPoints([base]);
    } else if (activeTool === "highlight") {
      if (textOnlyHighlight) {
        setSelectionBox({ startX: pxX, startY: pxY, curX: pxX, curY: pxY });
        setTextHighlightRects([]);
      } else {
        setDraftPoints([base]);
      }
    } else if (activeTool === "eraser") {
      eraseAtBasePoint(base);
    } else if (activeTool === "snip") {
      setSelectionBox({ startX: pxX, startY: pxY, curX: pxX, curY: pxY });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingText) {
      const { base } = getNormalizedPointer(e);
      const target = annotations.find(
        (a): a is TextAnnotation => a.id === draggingText.id && a.type === "text"
      );
      if (target) {
        onUpdateAnnotation({
          ...target,
          x: Math.max(0, Math.min(0.92, base.x - draggingText.offsetX)),
          y: Math.max(0, Math.min(0.95, base.y - draggingText.offsetY)),
        });
      }
      return;
    }

    if (!isPointerActive) return;
    const { base, pxX, pxY } = getNormalizedPointer(e);

    if (
      activeTool === "draw" ||
      (activeTool === "highlight" && !textOnlyHighlight)
    ) {
      setDraftPoints((prev) => {
        const last = prev[prev.length - 1];
        if (last && Math.hypot(base.x - last.x, base.y - last.y) < 0.002) {
          return prev;
        }
        return [...prev, base];
      });
    } else if (activeTool === "highlight" && textOnlyHighlight && selectionBox) {
      const nextBox = { ...selectionBox, curX: pxX, curY: pxY };
      setSelectionBox(nextBox);
      const dispRect: NormalizedRect = {
        x: Math.min(nextBox.startX, pxX) / dimensions.width,
        y: Math.min(nextBox.startY, pxY) / dimensions.height,
        width: Math.abs(pxX - nextBox.startX) / dimensions.width,
        height: Math.abs(pxY - nextBox.startY) / dimensions.height,
      };
      const baseSel = displayToBaseRect(dispRect, userRotation);
      const hitRects = textBoxes
        .filter((tb) => rectsIntersect(tb.rect, baseSel))
        .map((tb) => tb.rect);
      setTextHighlightRects(mergeLineRects(hitRects));
    } else if (activeTool === "eraser") {
      eraseAtBasePoint(base);
    } else if (activeTool === "snip" && selectionBox) {
      setSelectionBox({ ...selectionBox, curX: pxX, curY: pxY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingText) {
      setDraggingText(null);
      return;
    }
    if (!isPointerActive) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsPointerActive(false);

    if (activeTool === "draw" && draftPoints.length > 0) {
      const item: PenAnnotation = {
        id: `pen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: "pen",
        pageNumber,
        color: penColor,
        thickness: penThickness,
        points: draftPoints,
      };
      onAddAnnotation(item);
      setDraftPoints([]);
    } else if (activeTool === "highlight") {
      if (textOnlyHighlight) {
        if (textHighlightRects.length > 0) {
          const item: HighlightAnnotation = {
            id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: "highlight",
            mode: "text",
            pageNumber,
            color: highlightColor,
            thickness: highlightThickness,
            rects: textHighlightRects,
          };
          onAddAnnotation(item);
        }
        setTextHighlightRects([]);
        setSelectionBox(null);
      } else if (draftPoints.length > 0) {
        const item: HighlightAnnotation = {
          id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: "highlight",
          mode: "freehand",
          pageNumber,
          color: highlightColor,
          thickness: highlightThickness,
          points: draftPoints,
        };
        onAddAnnotation(item);
        setDraftPoints([]);
      }
    } else if (activeTool === "snip" && selectionBox && canvasRef.current) {
      const boxLeft = Math.min(selectionBox.startX, selectionBox.curX);
      const boxTop = Math.min(selectionBox.startY, selectionBox.curY);
      const boxWidth = Math.abs(selectionBox.curX - selectionBox.startX);
      const boxHeight = Math.abs(selectionBox.curY - selectionBox.startY);

      if (boxWidth > 20 && boxHeight > 20) {
        const canvas = canvasRef.current;
        const scaleX = canvas.width / canvas.offsetWidth;
        const scaleY = canvas.height / canvas.offsetHeight;
        const rawWidth = boxWidth * scaleX;
        const rawHeight = boxHeight * scaleY;
        const downscale = rawWidth > 1200 ? 1200 / rawWidth : 1;

        const cropCanvas = document.createElement("canvas");
        cropCanvas.width = Math.round(rawWidth * downscale);
        cropCanvas.height = Math.round(rawHeight * downscale);
        const cropCtx = cropCanvas.getContext("2d");

        if (cropCtx) {
          cropCtx.drawImage(
            canvas,
            boxLeft * scaleX,
            boxTop * scaleY,
            rawWidth,
            rawHeight,
            0,
            0,
            cropCanvas.width,
            cropCanvas.height
          );
          cropCanvas.toBlob(
            (blob) => {
              if (blob) onSnipDone(blob, pageNumber);
            },
            "image/webp",
            0.78
          );
        }
      }
      setSelectionBox(null);
    }
  };

  const handlePageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeTool !== "text") return;
    if ((e.target as HTMLElement).closest("[data-text-annotation]")) return;

    // First click outside an open text box commits/closes it; next click places a new box
    if (wasEditingOnPointerDownRef.current) {
      wasEditingOnPointerDownRef.current = false;
      return;
    }

    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const pxX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const pxY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    const base = displayToBasePoint(
      { x: pxX / rect.width, y: pxY / rect.height },
      userRotation
    );

    const id = `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const created: TextAnnotation = {
      id,
      type: "text",
      pageNumber,
      x: Math.min(0.85, base.x),
      y: Math.min(0.92, base.y),
      text: "",
      color: textColor,
      fontSize: textSize,
    };
    onAddAnnotation(created);
    setEditingTextId(id);
  };

  const scaleFactor = dimensions.width / 612;
  const cursorClass =
    activeTool === "draw" || activeTool === "highlight" || activeTool === "snip"
      ? "cursor-crosshair"
      : activeTool === "text"
      ? "cursor-text"
      : activeTool === "eraser"
      ? "cursor-cell"
      : "cursor-default";

  return (
    <div
      ref={setRefs}
      data-page-number={pageNumber}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onClick={handlePageClick}
      style={{
        width: dimensions.width,
        height: dimensions.height,
        touchAction: activeTool === "cursor" ? "auto" : "none",
      }}
      className={cn(
        "relative shadow-2xl rounded-sm border border-border/80 bg-white inline-block shrink-0 select-none",
        cursorClass
      )}
    >
      <canvas ref={canvasRef} className="block rounded-sm" />

      {/* Search Matches Overlay */}
      {searchMatches.length > 0 && (
        <div className="absolute inset-0 pointer-events-none">
          {searchMatches.map((m, idx) => {
            const disp = baseToDisplayRect(m, userRotation);
            const isCurrent = activeSearchMatchIndex === idx;
            return (
              <div
                key={`match-${idx}`}
                style={{
                  left: `${disp.x * 100}%`,
                  top: `${disp.y * 100}%`,
                  width: `${disp.width * 100}%`,
                  height: `${disp.height * 100}%`,
                }}
                className={cn(
                  "absolute rounded-[2px]",
                  isCurrent
                    ? "bg-orange-500/45 ring-2 ring-orange-500"
                    : "bg-yellow-300/45"
                )}
              />
            );
          })}
        </div>
      )}

      {/* Vector SVG Annotation Layer (Highlights + Pen Strokes) */}
      <svg
        width={dimensions.width}
        height={dimensions.height}
        viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
        className="absolute inset-0 pointer-events-none"
      >
        {annotations.map((item) => {
          if (item.type === "highlight") {
            if (item.mode === "text" && item.rects) {
              return (
                <g key={item.id} style={{ mixBlendMode: "multiply" }}>
                  {item.rects.map((r, idx) => {
                    const disp = baseToDisplayRect(r, userRotation);
                    return (
                      <rect
                        key={`${item.id}-${idx}`}
                        x={disp.x * dimensions.width}
                        y={disp.y * dimensions.height}
                        width={Math.max(2, disp.width * dimensions.width)}
                        height={Math.max(4, disp.height * dimensions.height)}
                        rx={2}
                        fill={item.color}
                        fillOpacity={0.45}
                      />
                    );
                  })}
                </g>
              );
            }
            if (item.points && item.points.length > 0) {
              return (
                <path
                  key={item.id}
                  d={buildSvgSmoothPath(
                    item.points,
                    dimensions.width,
                    dimensions.height,
                    userRotation
                  )}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={Math.max(4, item.thickness * scaleFactor)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.42}
                  style={{ mixBlendMode: "multiply" }}
                />
              );
            }
          }

          if (item.type === "pen" && item.points.length > 0) {
            return (
              <path
                key={item.id}
                d={buildSvgSmoothPath(
                  item.points,
                  dimensions.width,
                  dimensions.height,
                  userRotation
                )}
                fill="none"
                stroke={item.color}
                strokeWidth={Math.max(1, item.thickness * scaleFactor)}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          }

          return null;
        })}

        {/* Active Live Draft Stroke */}
        {draftPoints.length > 0 && activeTool === "draw" && (
          <path
            d={buildSvgSmoothPath(
              draftPoints,
              dimensions.width,
              dimensions.height,
              userRotation
            )}
            fill="none"
            stroke={penColor}
            strokeWidth={Math.max(1, penThickness * scaleFactor)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {draftPoints.length > 0 &&
          activeTool === "highlight" &&
          !textOnlyHighlight && (
            <path
              d={buildSvgSmoothPath(
                draftPoints,
                dimensions.width,
                dimensions.height,
                userRotation
              )}
              fill="none"
              stroke={highlightColor}
              strokeWidth={Math.max(4, highlightThickness * scaleFactor)}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={0.42}
              style={{ mixBlendMode: "multiply" }}
            />
          )}

        {/* Active Live Text-only Highlight Preview */}
        {textHighlightRects.length > 0 && (
          <g style={{ mixBlendMode: "multiply" }}>
            {textHighlightRects.map((r, idx) => {
              const disp = baseToDisplayRect(r, userRotation);
              return (
                <rect
                  key={`draft-hl-${idx}`}
                  x={disp.x * dimensions.width}
                  y={disp.y * dimensions.height}
                  width={disp.width * dimensions.width}
                  height={disp.height * dimensions.height}
                  rx={2}
                  fill={highlightColor}
                  fillOpacity={0.45}
                />
              );
            })}
          </g>
        )}
      </svg>

      {/* Text Box Annotations */}
      {annotations
        .filter((a): a is TextAnnotation => a.type === "text")
        .map((item) => {
          const dispPos = baseToDisplayPoint(
            { x: item.x, y: item.y },
            userRotation
          );
          const isEditing = editingTextId === item.id;
          const scaledFontSize = Math.max(10, item.fontSize * scaleFactor);

          return (
            <div
              key={item.id}
              data-text-annotation="true"
              style={{
                left: `${dispPos.x * 100}%`,
                top: `${dispPos.y * 100}%`,
                color: item.color,
                fontSize: `${scaledFontSize}px`,
                lineHeight: 1.25,
              }}
              onPointerDown={(e) => {
                if (activeTool === "eraser") return;
                e.stopPropagation();
                if (isEditing) return;
                const { base } = getNormalizedPointer(e);
                setDraggingText({
                  id: item.id,
                  offsetX: base.x - item.x,
                  offsetY: base.y - item.y,
                });
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setEditingTextId(item.id);
              }}
              className={cn(
                "absolute z-10 group/txt rounded transition-shadow",
                isEditing
                  ? "ring-2 ring-primary bg-white/95 shadow-md"
                  : "hover:ring-1 hover:ring-primary/50 hover:bg-white/70 cursor-move"
              )}
            >
              {isEditing ? (
                <div className="flex items-start gap-1 p-1">
                  <textarea
                    ref={textareaRef}
                    autoFocus
                    value={item.text}
                    placeholder="Type text..."
                    onChange={(e) =>
                      onUpdateAnnotation({ ...item, text: e.target.value })
                    }
                    onBlur={() => {
                      setEditingTextId(null);
                      if (!item.text.trim()) {
                        onDeleteAnnotation(item.id);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setEditingTextId(null);
                        if (!item.text.trim()) onDeleteAnnotation(item.id);
                      }
                    }}
                    rows={Math.max(1, item.text.split("\n").length)}
                    style={{
                      color: item.color,
                      fontSize: `${scaledFontSize}px`,
                      lineHeight: 1.25,
                    }}
                    className="min-w-[140px] max-w-[320px] bg-transparent outline-none resize font-sans font-medium select-text"
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onDeleteAnnotation(item.id);
                      setEditingTextId(null);
                    }}
                    className="p-0.5 rounded text-muted-foreground hover:text-destructive cursor-pointer shrink-0"
                    title="Delete text box"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => {
                    if (activeTool === "text" || activeTool === "cursor") {
                      setEditingTextId(item.id);
                    }
                  }}
                  className="px-1 py-0.5 whitespace-pre-wrap font-sans font-medium"
                >
                  {item.text || "Text"}
                </div>
              )}
            </div>
          );
        })}

      {/* Text-only Highlight Drag Selection Box */}
      {selectionBox && activeTool === "highlight" && textOnlyHighlight && (
        <div
          className="absolute border border-primary/70 bg-primary/10 pointer-events-none rounded-xs"
          style={{
            left: `${Math.min(selectionBox.startX, selectionBox.curX)}px`,
            top: `${Math.min(selectionBox.startY, selectionBox.curY)}px`,
            width: `${Math.abs(selectionBox.curX - selectionBox.startX)}px`,
            height: `${Math.abs(selectionBox.curY - selectionBox.startY)}px`,
          }}
        />
      )}

      {/* Snip Selection Overlay Box */}
      {selectionBox && activeTool === "snip" && (
        <div
          className="absolute border-2 border-primary bg-primary/20 pointer-events-none rounded shadow"
          style={{
            left: `${Math.min(selectionBox.startX, selectionBox.curX)}px`,
            top: `${Math.min(selectionBox.startY, selectionBox.curY)}px`,
            width: `${Math.abs(selectionBox.curX - selectionBox.startX)}px`,
            height: `${Math.abs(selectionBox.curY - selectionBox.startY)}px`,
          }}
        >
          <div className="absolute -top-6 left-0 bg-primary text-primary-foreground text-[10px] px-1.5 py-0.5 rounded shadow font-mono whitespace-nowrap">
            Snip P.{pageNumber} (
            {Math.round(Math.abs(selectionBox.curX - selectionBox.startX))} ×{" "}
            {Math.round(Math.abs(selectionBox.curY - selectionBox.startY))}px)
          </div>
        </div>
      )}

      {/* Page Pill Badge */}
      <div className="absolute bottom-2 right-2 bg-black/65 text-white text-[10px] font-mono px-1.5 py-0.5 rounded pointer-events-none">
        {pageNumber}
      </div>
    </div>
  );
}
