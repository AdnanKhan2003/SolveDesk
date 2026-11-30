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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { deletePdfFromStorage, getPdfFromStorage } from "@/lib/pdf-storage";
import { fetchPaperPdf, uploadPaperPdf } from "@/lib/paper-files";

type PdfDoc = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<{
    getViewport: (options: { scale: number }) => { width: number; height: number };
    render: (context: unknown) => { promise: Promise<void>; cancel: () => void };
  }>;
};

interface RealPdfViewerProps {
  paperId: string;
  currentPage: number;
  onPageChange: (page: number) => void;
  onTotalPagesDetected: (total: number) => void;
  onSnipComplete: (snipDataUrl: string, pageNumber: number) => void;
}

export function RealPdfViewer({
  paperId,
  currentPage,
  onPageChange,
  onTotalPagesDetected,
  onSnipComplete,
}: RealPdfViewerProps) {
  const [pdfDoc, setPdfDoc] = useState<PdfDoc | null>(null);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(110);
  const [loading, setLoading] = useState<boolean>(true);
  const [rendering, setRendering] = useState<boolean>(false);
  const [hasPdf, setHasPdf] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isSnipMode, setIsSnipMode] = useState<boolean>(false);

  const [selectionBox, setSelectionBox] = useState<{
    startX: number;
    startY: number;
    width: number;
    height: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadPdfFromData = useCallback(
    async (arrayBuffer: ArrayBuffer, fileName: string) => {
      setLoading(true);
      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url
        ).toString();

        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(arrayBuffer),
        });
        const doc = await loadingTask.promise;

        setPdfDoc(doc as unknown as PdfDoc);
        setTotalPages(doc.numPages);
        onTotalPagesDetected(doc.numPages);
        setHasPdf(true);
      } catch (err) {
        console.error("Failed to load PDF with pdfjs:", err);
      } finally {
        setLoading(false);
      }
    },
    [onTotalPagesDetected]
  );

  useEffect(() => {
    let isCancelled = false;

    async function loadPdf() {
      setLoading(true);
      setFileError(null);
      try {
        const serverPdf = await fetchPaperPdf(paperId);
        if (isCancelled) return;
        if (serverPdf) {
          await loadPdfFromData(serverPdf, "paper.pdf");
          return;
        }

        // older versions saved PDFs only in IndexedDB, upload those once
        const legacy = await getPdfFromStorage(paperId).catch(() => null);
        if (isCancelled) return;
        if (!legacy) {
          setHasPdf(false);
          setLoading(false);
          return;
        }
        await loadPdfFromData(await legacy.file.arrayBuffer(), legacy.fileName);
        await uploadPaperPdf(paperId, legacy.file, legacy.fileName);
        await deletePdfFromStorage(paperId).catch(() => undefined);
      } catch (err) {
        if (!isCancelled) {
          setFileError(err instanceof Error ? err.message : "Could not load the PDF");
          setLoading(false);
        }
      }
    }

    loadPdf();

    return () => {
      isCancelled = true;
    };
  }, [paperId, loadPdfFromData]);

  useEffect(() => {
    const doc = pdfDoc;
    if (!doc || !canvasRef.current) return;

    let activeRenderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    let isCurrent = true;

    async function renderPage() {
      if (!doc || !canvasRef.current) return;
      setRendering(true);
      try {
        const safePageNum = Math.min(Math.max(1, currentPage), doc.numPages);
        const page = await doc.getPage(safePageNum);

        if (!isCurrent || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");
        if (!context) return;

        const scale = zoom / 100;
        const viewport = page.getViewport({ scale });

        const outputScale = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform =
          outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

        const renderContext = {
          canvasContext: context,
          transform,
          viewport,
        };

        activeRenderTask = page.render(renderContext);
        await activeRenderTask.promise;
      } catch (err: unknown) {
        if (
          err instanceof Error &&
          err.name !== "RenderingCancelledException"
        ) {
          console.error("PDF render error:", err);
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
  }, [pdfDoc, currentPage, zoom]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.name.toLowerCase().endsWith(".pdf")) return;

    e.target.value = "";
    setUploading(true);
    setFileError(null);
    try {
      await uploadPaperPdf(paperId, file, file.name);
      await loadPdfFromData(await file.arrayBuffer(), file.name);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Could not upload the PDF");
    } finally {
      setUploading(false);
    }
  };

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

      const cropCanvas = document.createElement("canvas");
      cropCanvas.width = selectionBox.width * scaleX;
      cropCanvas.height = selectionBox.height * scaleY;
      const cropCtx = cropCanvas.getContext("2d");

      if (cropCtx) {
        cropCtx.drawImage(
          canvas,
          selectionBox.startX * scaleX,
          selectionBox.startY * scaleY,
          selectionBox.width * scaleX,
          selectionBox.height * scaleY,
          0,
          0,
          cropCanvas.width,
          cropCanvas.height
        );

        const dataUrl = cropCanvas.toDataURL("image/png");
        onSnipComplete(dataUrl, currentPage);
      }

      setIsSnipMode(false);
      setSelectionBox(null);
    }
    setIsDragging(false);
  };

  return (
    <div className="flex flex-col h-full bg-background border-r border-border overflow-hidden select-none">
      <div className="h-12 px-4 border-b border-border bg-card/60 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex items-center border border-border rounded-md px-1 bg-background">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
              disabled={currentPage <= 1 || !hasPdf}
              className="h-6 w-6 p-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <span className="text-xs px-2 font-mono text-muted-foreground">
              Page {currentPage} / {hasPdf ? totalPages : 1}
            </span>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages || !hasPdf}
              className="h-6 w-6 p-0"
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
            >
              <ZoomIn className="w-3 h-3" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasPdf && (
            <Button
              variant={isSnipMode ? "default" : "outline"}
              size="xs"
              onClick={() => setIsSnipMode(!isSnipMode)}
              className={`gap-1.5 text-xs ${
                isSnipMode
                  ? "bg-primary text-primary-foreground animate-pulse"
                  : ""
              }`}
              title="Box-select any question to crop into notes"
            >
              <Crop className="w-3.5 h-3.5" />
              <span>{isSnipMode ? "Drag Box on PDF..." : "Snip"}</span>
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
            className="gap-1.5 text-xs"
            title="Upload official PYQ PDF from your computer"
            disabled={uploading}
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>{uploading ? "Uploading..." : hasPdf ? "Replace PDF" : "Upload PDF"}</span>
          </Button>
        </div>
      </div>

      {fileError && (
        <div className="px-4 py-2 text-xs text-destructive bg-destructive/10 border-b border-border">
          {fileError}
        </div>
      )}

      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        className={`flex-1 overflow-auto bg-neutral-900/60 p-6 flex justify-center items-start ${
          isSnipMode ? "cursor-crosshair" : ""
        }`}
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center p-16 text-muted-foreground space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-xs">Loading PDF document...</p>
          </div>
        ) : hasPdf ? (
          <div className="relative shadow-2xl rounded-sm border border-border/80 bg-white inline-block">
            <canvas ref={canvasRef} className="block rounded-sm" />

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
                  Question Snip ({Math.round(selectionBox.width)} ×{" "}
                  {Math.round(selectionBox.height)}px)
                </div>
              </div>
            )}

            {rendering && (
              <div className="absolute top-3 right-3 bg-card/80 backdrop-blur border border-border px-2 py-1 rounded text-[10px] text-muted-foreground flex items-center gap-1 shadow">
                <Loader2 className="w-3 h-3 animate-spin text-primary" />
                Rendering...
              </div>
            )}
          </div>
        ) : (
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
