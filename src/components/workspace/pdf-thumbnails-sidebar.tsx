"use client";

import React, { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { cn } from "@/lib/utils";

interface PdfThumbnailsSidebarProps {
  doc: PDFDocumentProxy;
  currentPage: number;
  annotatedPages: ReadonlySet<number>;
  onSelectPage: (page: number) => void;
}

function ThumbnailItem({
  doc,
  pageNumber,
  isActive,
  hasAnnotations,
  root,
  onSelect,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  isActive: boolean;
  hasAnnotations: boolean;
  root: HTMLElement | null;
  onSelect: () => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isActive) buttonRef.current?.scrollIntoView({ block: "nearest" });
  }, [isActive]);

  // render a thumbnail once it first scrolls near view, so long PDFs don't render every page up front
  useEffect(() => {
    const el = buttonRef.current;
    if (!el || visible) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), {
      root,
      rootMargin: "400px 0px",
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [root, visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let task: RenderTask | null = null;
    (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(0.3, 132 / base.width) });
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        task = page.render({ canvas, viewport });
        await task.promise;
      } catch {
        // cancelled renders are expected while scrolling
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageNumber, visible]);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onSelect}
      aria-label={`Go to page ${pageNumber}`}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "w-full flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-colors cursor-pointer group",
        isActive ? "border-primary bg-primary/10" : "border-transparent hover:border-border hover:bg-muted/40"
      )}
    >
      <div className="relative rounded border border-border/80 bg-white overflow-hidden min-h-16 min-w-12">
        <canvas ref={canvasRef} className="block max-w-full" />
        {hasAnnotations && (
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white" title="Has annotations" />
        )}
      </div>
      <span
        className={cn(
          "text-[10px] font-mono",
          isActive ? "text-primary font-bold" : "text-muted-foreground group-hover:text-foreground"
        )}
      >
        {pageNumber}
      </span>
    </button>
  );
}

export function PdfThumbnailsSidebar({ doc, currentPage, annotatedPages, onSelectPage }: PdfThumbnailsSidebarProps) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  return (
    <aside ref={setRoot} className="w-32 border-r border-border bg-card/60 shrink-0 overflow-y-auto p-2 space-y-1">
      {Array.from({ length: doc.numPages }, (_, i) => i + 1).map((pageNumber) => (
        <ThumbnailItem
          key={pageNumber}
          doc={doc}
          pageNumber={pageNumber}
          isActive={pageNumber === currentPage}
          hasAnnotations={annotatedPages.has(pageNumber)}
          root={root}
          onSelect={() => onSelectPage(pageNumber)}
        />
      ))}
    </aside>
  );
}
