"use client";

import React, { useEffect, useRef } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { cn } from "@/lib/utils";
import type { PdfAnnotationItem } from "./pdf-editor-types";

interface PdfThumbnailsSidebarProps {
  pdfDoc: PDFDocumentProxy;
  totalPages: number;
  currentPage: number;
  pageRotations: Record<string, number>;
  annotations: PdfAnnotationItem[];
  onSelectPage: (page: number) => void;
}

function ThumbnailItem({
  pdfDoc,
  pageNumber,
  isActive,
  rotation,
  hasAnnotations,
  onSelect,
}: {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  isActive: boolean;
  rotation: number;
  hasAnnotations: boolean;
  onSelect: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null =
      null;

    async function drawThumb() {
      if (!canvasRef.current) return;
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;

        const targetRotation = (page.rotate + rotation) % 360;
        const baseViewport = page.getViewport({
          scale: 1,
          rotation: targetRotation,
        });
        const scale = Math.min(0.26, 132 / baseViewport.width);
        const viewport = page.getViewport({
          scale,
          rotation: targetRotation,
        });

        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        renderTask = page.render({
          canvasContext: ctx,
          canvas,
          viewport,
        });
        await renderTask.promise;
      } catch {
        // Ignore cancelled thumbnail render
      }
    }

    drawThumb();
    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [pdfDoc, pageNumber, rotation]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-all cursor-pointer group",
        isActive
          ? "border-primary bg-primary/10 shadow-xs"
          : "border-transparent hover:border-border hover:bg-muted/40"
      )}
    >
      <div className="relative rounded border border-border/80 bg-white overflow-hidden shadow-xs">
        <canvas ref={canvasRef} className="block max-w-full" />
        {hasAnnotations && (
          <span
            className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white"
            title="Has annotations"
          />
        )}
      </div>
      <span
        className={cn(
          "text-[10px] font-mono",
          isActive
            ? "text-primary font-bold"
            : "text-muted-foreground group-hover:text-foreground"
        )}
      >
        Page {pageNumber}
      </span>
    </button>
  );
}

export function PdfThumbnailsSidebar({
  pdfDoc,
  totalPages,
  currentPage,
  pageRotations,
  annotations,
  onSelectPage,
}: PdfThumbnailsSidebarProps) {
  const annotatedPages = new Set(annotations.map((a) => a.pageNumber));

  return (
    <aside className="w-36 sm:w-44 border-r border-border bg-card/60 shrink-0 overflow-y-auto p-2 space-y-2 hidden sm:block">
      <div className="px-1.5 py-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        Pages ({totalPages})
      </div>
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
        <ThumbnailItem
          key={pageNum}
          pdfDoc={pdfDoc}
          pageNumber={pageNum}
          isActive={pageNum === currentPage}
          rotation={pageRotations[String(pageNum)] || 0}
          hasAnnotations={annotatedPages.has(pageNum)}
          onSelect={() => onSelectPage(pageNum)}
        />
      ))}
    </aside>
  );
}
