"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Crop, Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SnipRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnipResult {
  blob: Blob;
  page: number;
  rect: SnipRect;
}

interface PdfViewerProps {
  resourceId: string;
  onSnip?: (snip: SnipResult) => Promise<void>;
}

const PAGE_GAP = 16;
const SIDE_PADDING = 32;
const SNIP_TARGET_WIDTH = 2000;
const MAX_SNIP_BYTES = 5 * 1024 * 1024;

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  return pdfjs;
}

async function fetchPdf(resourceId: string): Promise<ArrayBuffer> {
  const res = await fetch(`/api/v1/resources/${encodeURIComponent(resourceId)}/pdf`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(typeof body?.message === "string" ? body.message : "Could not load the PDF");
  }
  return res.arrayBuffer();
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create the image"))), "image/png")
  );
}

// renders the selected area from a fresh high-resolution render so snips stay sharp at any zoom
async function renderSnip(doc: PDFDocumentProxy, pageNumber: number, rect: SnipRect): Promise<Blob> {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  let scale = Math.min(4, SNIP_TARGET_WIDTH / base.width);

  for (let attempt = 0; attempt < 4; attempt++) {
    const viewport = page.getViewport({ scale });
    const full = document.createElement("canvas");
    full.width = Math.floor(viewport.width);
    full.height = Math.floor(viewport.height);
    await page.render({ canvas: full, viewport }).promise;

    const crop = document.createElement("canvas");
    crop.width = Math.max(1, Math.round(rect.width * full.width));
    crop.height = Math.max(1, Math.round(rect.height * full.height));
    crop
      .getContext("2d")
      ?.drawImage(full, rect.x * full.width, rect.y * full.height, crop.width, crop.height, 0, 0, crop.width, crop.height);

    const blob = await canvasToPng(crop);
    if (blob.size <= MAX_SNIP_BYTES) return blob;
    scale *= 0.7;
  }
  throw new Error("The selected area is too large to save as an image");
}

export function PdfViewer({ resourceId, onSnip }: PdfViewerProps) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [baseSize, setBaseSize] = useState<{ width: number; height: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const [containerWidth, setContainerWidth] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [snipMode, setSnipMode] = useState(false);
  const [snipBusy, setSnipBusy] = useState(false);
  const [snipError, setSnipError] = useState<string | null>(null);
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let task: PDFDocumentLoadingTask | null = null;

    (async () => {
      try {
        const [pdfjs, data] = await Promise.all([loadPdfJs(), fetchPdf(resourceId)]);
        if (cancelled) return;
        task = pdfjs.getDocument({ data: new Uint8Array(data) });
        const loaded = await task.promise;
        if (cancelled) return;
        const first = (await loaded.getPage(1)).getViewport({ scale: 1 });
        if (cancelled) return;
        setBaseSize({ width: first.width, height: first.height });
        setDoc(loaded);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the PDF");
      }
    })();

    return () => {
      cancelled = true;
      void task?.destroy();
    };
  }, [resourceId]);

  useEffect(() => {
    const el = scrollEl;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let first = true;
    const observer = new ResizeObserver(([entry]) => {
      clearTimeout(timer);
      const width = entry.contentRect.width;
      if (width === 0) return;
      if (first) setContainerWidth(width);
      else timer = setTimeout(() => setContainerWidth(width), 150);
      first = false;
    });
    observer.observe(el);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [scrollEl]);

  const scale =
    baseSize && containerWidth > 0
      ? Math.max(0.2, ((containerWidth - SIDE_PADDING) / baseSize.width) * (zoom / 100))
      : 0;

  const handleScroll = useCallback(() => {
    const el = scrollEl;
    if (!el) return;
    const marker = el.scrollTop + el.clientHeight / 3;
    let page = 1;
    for (const child of el.querySelectorAll<HTMLElement>("[data-page]")) {
      if (child.offsetTop <= marker) page = Number(child.dataset.page);
      else break;
    }
    setCurrentPage(page);
  }, [scrollEl]);

  const handleSnip = async (pageNumber: number, rect: SnipRect) => {
    if (!doc || !onSnip) return;
    setSnipBusy(true);
    setSnipError(null);
    try {
      const blob = await renderSnip(doc, pageNumber, rect);
      await onSnip({ blob, page: pageNumber, rect });
      setSnipMode(false);
    } catch (err) {
      setSnipError((err as { message?: string } | null)?.message || "Could not save the snip");
    } finally {
      setSnipBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-background">
      <div className="h-10 px-2 sm:px-3 border-b border-border bg-card/60 flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] font-mono text-muted-foreground whitespace-nowrap">
          {doc ? `Page ${currentPage} / ${doc.numPages}` : "PDF"}
        </span>
        <div className="flex items-center gap-1.5">
          <div className="flex items-center border border-border rounded-md bg-background">
            <Button
              variant="ghost"
              size="icon-xs"
              title="Zoom out"
              disabled={!doc || zoom <= 50}
              onClick={() => setZoom((z) => Math.max(50, z - 10))}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </Button>
            <span className="text-[10px] font-mono text-muted-foreground w-9 text-center">{zoom}%</span>
            <Button
              variant="ghost"
              size="icon-xs"
              title="Zoom in"
              disabled={!doc || zoom >= 250}
              onClick={() => setZoom((z) => Math.min(250, z + 10))}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </Button>
          </div>
          {onSnip && (
            <Button
              variant={snipMode ? "default" : "outline"}
              size="xs"
              className="gap-1.5 text-xs"
              disabled={!doc || snipBusy}
              onClick={() => {
                setSnipMode((m) => !m);
                setSnipError(null);
              }}
              title="Drag a box on the PDF to add it to your notes"
            >
              {snipBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crop className="w-3.5 h-3.5" />}
              {snipBusy ? "Saving..." : snipMode ? "Drag on a page" : "Snip"}
            </Button>
          )}
        </div>
      </div>

      {snipError && (
        <div className="px-3 py-1.5 text-xs text-destructive bg-destructive/10 border-b border-border">{snipError}</div>
      )}

      <div
        ref={setScrollEl}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-auto bg-muted/40 dark:bg-neutral-900/60"
      >
        {error ? (
          <p className="p-6 text-xs text-destructive text-center">{error}</p>
        ) : !doc || !baseSize || !scale ? (
          <div className="flex flex-col items-center justify-center gap-2 p-16 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
            <p className="text-xs">Loading PDF...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center py-4 px-4 w-max min-w-full" style={{ gap: PAGE_GAP }}>
            {Array.from({ length: doc.numPages }, (_, i) => (
              <PdfPage
                key={i + 1}
                doc={doc}
                pageNumber={i + 1}
                scale={scale}
                estimate={{ width: baseSize.width * scale, height: baseSize.height * scale }}
                root={scrollEl}
                snipMode={snipMode && !snipBusy}
                onSnip={handleSnip}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface PdfPageProps {
  doc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  estimate: { width: number; height: number };
  root: HTMLElement | null;
  snipMode: boolean;
  onSnip: (pageNumber: number, rect: SnipRect) => void;
}

function PdfPage({ doc, pageNumber, scale, estimate, root, snipMode, onSnip }: PdfPageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [renderedScale, setRenderedScale] = useState<number | null>(null);
  const rendered = visible && renderedScale === scale;
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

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

  const width = size?.width ?? estimate.width;
  const height = size?.height ?? estimate.height;

  const pointFrom = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (e.clientY - box.top) / box.height)),
    };
  };

  const finishDrag = () => {
    if (!drag) return;
    const rect = {
      x: Math.min(drag.x0, drag.x1),
      y: Math.min(drag.y0, drag.y1),
      width: Math.abs(drag.x1 - drag.x0),
      height: Math.abs(drag.y1 - drag.y0),
    };
    setDrag(null);
    if (rect.width * width >= 12 && rect.height * height >= 12) onSnip(pageNumber, rect);
  };

  return (
    <div
      ref={wrapperRef}
      data-page={pageNumber}
      className="relative bg-white shadow-md rounded-sm shrink-0"
      style={{ width, height }}
    >
      <canvas ref={canvasRef} className="block rounded-sm" style={{ width, height }} />
      {!rendered && (
        <span className="absolute inset-0 flex items-center justify-center text-[11px] text-neutral-400">
          Page {pageNumber}
        </span>
      )}
      {snipMode && (
        <div
          className="absolute inset-0 cursor-crosshair touch-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const p = pointFrom(e);
            setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
          }}
          onPointerMove={(e) => {
            if (!drag) return;
            const p = pointFrom(e);
            setDrag((d) => (d ? { ...d, x1: p.x, y1: p.y } : d));
          }}
          onPointerUp={finishDrag}
          onPointerCancel={() => setDrag(null)}
        >
          {drag && (
            <div
              className={cn("absolute border-2 border-primary bg-primary/15 rounded-sm pointer-events-none")}
              style={{
                left: `${Math.min(drag.x0, drag.x1) * 100}%`,
                top: `${Math.min(drag.y0, drag.y1) * 100}%`,
                width: `${Math.abs(drag.x1 - drag.x0) * 100}%`,
                height: `${Math.abs(drag.y1 - drag.y0) * 100}%`,
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
