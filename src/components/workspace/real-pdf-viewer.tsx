"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Crop,
  Upload,
  Loader2,
} from "@/components/icons/animated-icons";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { getPdfFromStorage, savePdfToStorage } from "@/lib/pdf-storage";
import { useSession } from "@/lib/auth-client";

type PdfDoc = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<{
    getViewport: (options: { scale: number }) => { width: number; height: number };
    render: (context: unknown) => { promise: Promise<void>; cancel: () => void };
  }>;
};

interface RealPdfViewerProps {
  paperId: string;
  pdfUrl?: string;
  currentPage: number;
  onPageChange: (page: number) => void;
  onTotalPagesDetected: (total: number) => void;
  onSnipComplete: (snipDataUrl: string, pageNumber: number) => void;
}

interface PdfPageCanvasProps {
  pdfDoc: PdfDoc;
  pageNumber: number;
  zoom: number;
  isSnipMode: boolean;
  registerPageRef: (page: number, el: HTMLDivElement | null) => void;
  onSnipDone: (blob: Blob, pageNumber: number) => void;
}

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  zoom,
  isSnipMode,
  registerPageRef,
  onSnipDone,
}: PdfPageCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendering, setRendering] = useState<boolean>(false);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: Math.round(612 * (zoom / 100)),
    height: Math.round(792 * (zoom / 100)),
  });

  // Per-page snip selection state
  const [selectionBox, setSelectionBox] = useState<{
    startX: number;
    startY: number;
    width: number;
    height: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Register page ref with parent for scroll-to-page & active page detection
  const setRefs = useCallback(
    (el: HTMLDivElement | null) => {
      wrapperRef.current = el;
      registerPageRef(pageNumber, el);
    },
    [pageNumber, registerPageRef]
  );

  // Render PDF page onto canvas immediately on load or zoom change
  useEffect(() => {
    let activeRenderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    let isCurrent = true;

    async function renderPage() {
      if (!canvasRef.current) return;
      setRendering(true);
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (!isCurrent || !canvasRef.current) return;

        const scale = zoom / 100;
        const viewport = page.getViewport({ scale });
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
          outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

        activeRenderTask = page.render({
          canvasContext: context,
          transform,
          viewport,
        });
        await activeRenderTask.promise;
      } catch (err: unknown) {
        if (
          err instanceof Error &&
          err.name !== "RenderingCancelledException"
        ) {
          console.error(`PDF render error on page ${pageNumber}:`, err);
        }
      } finally {
        if (isCurrent) setRendering(false);
      }
    }

    renderPage();

    return () => {
      isCurrent = false;
      if (activeRenderTask) {
        activeRenderTask.cancel();
      }
    };
  }, [pdfDoc, pageNumber, zoom]);

  // Snip mouse handlers scoped to this page's canvas
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isSnipMode || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));

    setSelectionBox({ startX: x, startY: y, width: 0, height: 0 });
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !selectionBox || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const currentX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const currentY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));

    setSelectionBox({
      startX: Math.min(selectionBox.startX, currentX),
      startY: Math.min(selectionBox.startY, currentY),
      width: Math.abs(currentX - selectionBox.startX),
      height: Math.abs(currentY - selectionBox.startY),
    });
  };

  const handleMouseUp = () => {
    if (
      isDragging &&
      selectionBox &&
      selectionBox.width > 20 &&
      selectionBox.height > 20 &&
      canvasRef.current
    ) {
      const canvas = canvasRef.current;
      const scaleX = canvas.width / canvas.offsetWidth;
      const scaleY = canvas.height / canvas.offsetHeight;

      const rawWidth = selectionBox.width * scaleX;
      const rawHeight = selectionBox.height * scaleY;
      // Cap snip width at 1200px to keep file size tiny (~20-60KB) and uploads fast
      const downscale = rawWidth > 1200 ? 1200 / rawWidth : 1;

      const cropCanvas = document.createElement("canvas");
      cropCanvas.width = Math.round(rawWidth * downscale);
      cropCanvas.height = Math.round(rawHeight * downscale);
      const cropCtx = cropCanvas.getContext("2d");

      if (cropCtx) {
        cropCtx.drawImage(
          canvas,
          selectionBox.startX * scaleX,
          selectionBox.startY * scaleY,
          rawWidth,
          rawHeight,
          0,
          0,
          cropCanvas.width,
          cropCanvas.height
        );

        cropCanvas.toBlob(
          (blob) => {
            if (blob) {
              onSnipDone(blob, pageNumber);
            }
          },
          "image/webp",
          0.78
        );
      }
    }
    setSelectionBox(null);
    setIsDragging(false);
  };

  return (
    <div
      ref={setRefs}
      data-page-number={pageNumber}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      style={{ minWidth: dimensions.width, minHeight: dimensions.height }}
      className="relative shadow-2xl rounded-sm border border-border/80 bg-white inline-block shrink-0"
    >
      <canvas ref={canvasRef} className="block rounded-sm" />

      {/* Page Pill Badge */}
      <div className="absolute bottom-2 right-2 bg-black/65 text-white text-[10px] font-mono px-1.5 py-0.5 rounded pointer-events-none">
        {pageNumber}
      </div>

      {/* Snip Selection Overlay Box */}
      {selectionBox && (
        <div
          className="absolute border-2 border-primary bg-primary/20 pointer-events-none rounded shadow"
          style={{
            left: `${selectionBox.startX}px`,
            top: `${selectionBox.startY}px`,
            width: `${selectionBox.width}px`,
            height: `${selectionBox.height}px`,
          }}
        >
          <div className="absolute -top-6 left-0 bg-primary text-primary-foreground text-[10px] px-1.5 py-0.5 rounded shadow font-mono">
            Snip P.{pageNumber} ({Math.round(selectionBox.width)} ×{" "}
            {Math.round(selectionBox.height)}px)
          </div>
        </div>
      )}
    </div>
  );
}

export function RealPdfViewer({
  paperId,
  pdfUrl,
  currentPage,
  onPageChange,
  onTotalPagesDetected,
  onSnipComplete,
}: RealPdfViewerProps) {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [pdfDoc, setPdfDoc] = useState<PdfDoc | null>(null);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(110);
  const [loading, setLoading] = useState<boolean>(true);
  const [hasPdf, setHasPdf] = useState<boolean>(false);
  const [isSnipMode, setIsSnipMode] = useState<boolean>(false);
  const [uploadingSnip, setUploadingSnip] = useState<boolean>(false);
  const [uploadingPdf, setUploadingPdf] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const isProgrammaticScroll = useRef<boolean>(false);
  const onTotalPagesDetectedRef = useRef(onTotalPagesDetected);
  onTotalPagesDetectedRef.current = onTotalPagesDetected;

  const registerPageRef = useCallback(
    (page: number, el: HTMLDivElement | null) => {
      if (el) {
        pageRefs.current.set(page, el);
      } else {
        pageRefs.current.delete(page);
      }
    },
    []
  );

  // Load pdf.js worker & parse PDF buffer
  const loadPdfFromData = useCallback(async (arrayBuffer: ArrayBuffer) => {
    setLoading(true);
    try {
      const pdfjsLib = await import("pdfjs-dist");
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

      const loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(arrayBuffer),
      });
      const doc = await loadingTask.promise;

      setPdfDoc(doc as unknown as PdfDoc);
      setTotalPages(doc.numPages);
      onTotalPagesDetectedRef.current(doc.numPages);
      setHasPdf(true);
    } catch (err) {
      console.error("Failed to load PDF with pdfjs:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load PDF from IndexedDB first, falling back to Cloudinary pdfUrl for cross-device sync
  useEffect(() => {
    let isCancelled = false;

    async function checkStoredPdf() {
      setLoading(true);
      try {
        const stored = await getPdfFromStorage(paperId);
        if (stored && !isCancelled) {
          const buffer = await stored.file.arrayBuffer();
          await loadPdfFromData(buffer);
          return;
        }

        if (pdfUrl && !isCancelled) {
          const res = await fetch(pdfUrl);
          if (res.ok && !isCancelled) {
            const blob = await res.blob();
            await savePdfToStorage(paperId, blob, `${paperId}.pdf`);
            const buffer = await blob.arrayBuffer();
            if (!isCancelled) {
              await loadPdfFromData(buffer);
              return;
            }
          }
        }

        if (!isCancelled) {
          setHasPdf(false);
          setLoading(false);
        }
      } catch (err) {
        console.error("Error loading PDF:", err);
        if (!isCancelled) {
          setHasPdf(false);
          setLoading(false);
        }
      }
    }

    checkStoredPdf();

    return () => {
      isCancelled = true;
    };
  }, [paperId, pdfUrl, loadPdfFromData]);

  // Smoothly scroll to target page when < / > buttons are clicked
  const scrollToPage = (targetPage: number) => {
    const clamped = Math.min(Math.max(1, targetPage), totalPages);
    onPageChange(clamped);

    const el = pageRefs.current.get(clamped);
    if (el) {
      isProgrammaticScroll.current = true;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => {
        isProgrammaticScroll.current = false;
      }, 450);
    }
  };

  // Update active page indicator naturally as user scrolls vertically
  const handleScroll = () => {
    if (isProgrammaticScroll.current || !containerRef.current) return;
    const container = containerRef.current;
    const containerCenter = container.scrollTop + container.clientHeight * 0.35;

    let closestPage = currentPage;
    let minDistance = Infinity;

    pageRefs.current.forEach((el, pageNum) => {
      const dist = Math.abs(el.offsetTop - containerCenter);
      if (dist < minDistance) {
        minDistance = dist;
        closestPage = pageNum;
      }
    });

    if (closestPage !== currentPage) {
      onPageChange(closestPage);
    }
  };

  // Handle local file selection: render immediately from IndexedDB + sync to Cloudinary
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.name.toLowerCase().endsWith(".pdf")) return;

    const buffer = await file.arrayBuffer();
    await savePdfToStorage(paperId, file, file.name);
    await loadPdfFromData(buffer);

    setUploadingPdf(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/v1/papers/${paperId}/pdf`, {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ["papers"] });
        queryClient.invalidateQueries({ queryKey: ["papers", paperId] });
      }
    } catch (err) {
      console.error("[RealPdfViewer] Cloud PDF sync failed:", err);
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleSnipDone = async (blob: Blob, pageNumber: number) => {
    setIsSnipMode(false);
    setUploadingSnip(true);
    try {
      // 1. Get short-lived signed upload params (0 DB queries; session enforced by proxy.ts)
      const signRes = await fetch("/api/v1/snips/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperId,
          pageNumber,
          userId: session?.user?.id,
        }),
      });
      const signJson = await signRes.json();
      if (!signRes.ok || !signJson?.data?.signature) {
        throw new Error(signJson?.message || "Failed to sign snip upload");
      }

      const { signature, timestamp, cloudName, apiKey, folder, publicId } =
        signJson.data;

      // 2. Upload compressed WebP Blob directly from browser to Cloudinary
      const formData = new FormData();
      formData.append("file", blob, `snip-page-${pageNumber}.webp`);
      formData.append("api_key", apiKey);
      formData.append("timestamp", String(timestamp));
      formData.append("signature", signature);
      formData.append("folder", folder);
      formData.append("public_id", publicId);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: "POST",
          body: formData,
        }
      );
      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok || !uploadJson?.secure_url) {
        throw new Error(
          uploadJson?.error?.message || "Cloudinary direct upload failed"
        );
      }

      onSnipComplete(uploadJson.secure_url, pageNumber);
    } catch (err) {
      console.error("[RealPdfViewer] Snip upload failed:", err);
    } finally {
      setUploadingSnip(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background border-r border-border overflow-hidden select-none">
      {/* Top Controls Toolbar */}
      <div className="min-h-12 py-1.5 px-2.5 sm:px-4 border-b border-border bg-card/60 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 shrink-0">
        {/* Page Switcher & Zoom */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center border border-border rounded-md px-1 bg-background">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => scrollToPage(currentPage - 1)}
              disabled={currentPage <= 1 || !hasPdf}
              className="h-6 w-6 p-0"
              title="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <span className="text-xs px-1 sm:px-2 font-mono text-muted-foreground">
              <span className="hidden xs:inline">Page </span>
              {currentPage} / {hasPdf ? totalPages : 1}
            </span>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => scrollToPage(currentPage + 1)}
              disabled={currentPage >= totalPages || !hasPdf}
              className="h-6 w-6 p-0"
              title="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          <div className="flex items-center border border-border rounded-md px-1 bg-background">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setZoom((z) => Math.max(60, z - 10))}
              disabled={!hasPdf}
              className="h-6 w-6 p-0"
              title="Zoom out"
            >
              <ZoomOut className="w-3 h-3" />
            </Button>
            <span className="text-[10px] px-1 font-mono text-muted-foreground">
              {zoom}%
            </span>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setZoom((z) => Math.min(180, z + 10))}
              disabled={!hasPdf}
              className="h-6 w-6 p-0"
              title="Zoom in"
            >
              <ZoomIn className="w-3 h-3" />
            </Button>
          </div>
        </div>

        {/* Snip & Upload Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {hasPdf && (
            <Button
              variant={isSnipMode ? "default" : "outline"}
              size="xs"
              onClick={() => setIsSnipMode(!isSnipMode)}
              disabled={uploadingSnip}
              className={`gap-1.5 text-xs h-7 px-2 sm:px-2.5 ${
                isSnipMode
                  ? "bg-primary text-primary-foreground animate-pulse"
                  : ""
              }`}
              title="Box-select any diagram or question to insert into notes"
            >
              {uploadingSnip ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crop className="w-3.5 h-3.5" />
              )}
              <span>
                {uploadingSnip
                  ? "Uploading..."
                  : isSnipMode
                  ? "Drag Box..."
                  : "Snip"}
              </span>
            </Button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            onChange={handleFileUpload}
            className="hidden"
          />

          <Button
            variant="outline"
            size="xs"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingPdf}
            className="gap-1.5 text-xs h-7 px-2 sm:px-2.5"
            title="Upload official PYQ PDF from your computer"
          >
            {uploadingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {uploadingPdf
                ? "Syncing PDF..."
                : hasPdf
                ? "Replace PDF"
                : "Upload PDF"}
            </span>
            <span className="sm:hidden">
              {uploadingPdf ? "Syncing..." : hasPdf ? "Replace" : "Upload"}
            </span>
          </Button>
        </div>
      </div>

      {/* Main Continuous Vertical Scroll Canvas Area */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className={`flex-1 overflow-auto bg-neutral-900/60 p-2 sm:p-6 flex flex-col items-center gap-4 ${
          isSnipMode ? "cursor-crosshair" : ""
        }`}
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center p-16 text-muted-foreground space-y-3 my-auto">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-xs">Loading PDF document...</p>
          </div>
        ) : hasPdf && pdfDoc ? (
          Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
            (pageNum) => (
              <PdfPageCanvas
                key={pageNum}
                pdfDoc={pdfDoc}
                pageNumber={pageNum}
                zoom={zoom}
                isSnipMode={isSnipMode}
                registerPageRef={registerPageRef}
                onSnipDone={handleSnipDone}
              />
            )
          )
        ) : (
          /* Empty State: Prompt to upload real PDF */
          <EmptyState
            icon={Upload}
            title="No PDF Uploaded Yet"
            description="Upload your official Previous Year Question paper (.pdf). SolveDesk will render every printed page, diagram, and equation with sharp visual fidelity."
            action={
              <Button
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="gap-2 font-semibold text-xs"
              >
                <Upload className="w-4 h-4" />
                Select PDF File from Computer
              </Button>
            }
            className="my-auto max-w-md bg-card/50"
          />
        )}
      </div>
    </div>
  );
}
