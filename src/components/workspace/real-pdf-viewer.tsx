"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { toast } from "sonner";
import {
  Upload,
  Loader2,
  Search,
  ChevronUp,
  ChevronDown,
  X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import {
  getPdfFromStorage,
  savePdfToStorage,
  getPdfAnnotationsFromStorage,
  savePdfAnnotationsToStorage,
} from "@/lib/pdf-storage";
import { useSession } from "@/lib/auth-client";
import {
  DRAW_COLORS,
  EMPTY_PDF_ANNOTATIONS,
  HIGHLIGHT_COLORS,
  TEXT_COLORS,
  type NormalizedRect,
  type PdfAnnotationDocument,
  type PdfAnnotationItem,
  type PdfTool,
} from "./pdf-editor-types";
import { PdfAnnotationToolbar } from "./pdf-annotation-toolbar";
import { PdfThumbnailsSidebar } from "./pdf-thumbnails-sidebar";
import { PdfPageCanvas } from "./pdf-page-canvas";
import {
  exportAnnotatedPdfBytes,
  triggerPdfBlobDownload,
} from "./pdf-export";

interface RealPdfViewerProps {
  paperId: string;
  pdfUrl?: string;
  currentPage: number;
  onPageChange: (page: number) => void;
  onTotalPagesDetected: (total: number) => void;
  onSnipComplete: (snipDataUrl: string, pageNumber: number) => void;
}

interface PdfSearchMatch {
  pageNumber: number;
  rect: NormalizedRect;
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

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(110);
  const [loading, setLoading] = useState<boolean>(true);
  const [hasPdf, setHasPdf] = useState<boolean>(false);

  // Edge-style editor state
  const [showThumbnails, setShowThumbnails] = useState<boolean>(false);
  const [activeTool, setActiveTool] = useState<PdfTool>("cursor");
  const [highlightColor, setHighlightColor] = useState<string>(
    HIGHLIGHT_COLORS[0].value
  );
  const [highlightThickness, setHighlightThickness] = useState<number>(18);
  const [textOnlyHighlight, setTextOnlyHighlight] = useState<boolean>(false);
  const [penColor, setPenColor] = useState<string>(DRAW_COLORS[0]);
  const [penThickness, setPenThickness] = useState<number>(2.5);
  const [textColor, setTextColor] = useState<string>(TEXT_COLORS[0]);
  const [textSize, setTextSize] = useState<number>(14);

  // Annotation document + undo/redo history
  const [annotationsDoc, setAnnotationsDoc] = useState<PdfAnnotationDocument>(
    EMPTY_PDF_ANNOTATIONS
  );
  const [past, setPast] = useState<PdfAnnotationDocument[]>([]);
  const [future, setFuture] = useState<PdfAnnotationDocument[]>([]);
  const [hasUnsavedAnnotations, setHasUnsavedAnnotations] = useState(false);
  const [savingAnnotations, setSavingAnnotations] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Upload states
  const [uploadingSnip, setUploadingSnip] = useState<boolean>(false);
  const [uploadingPdf, setUploadingPdf] = useState<boolean>(false);

  // Find-in-PDF state
  const [showFindBar, setShowFindBar] = useState<boolean>(false);
  const [findQuery, setFindQuery] = useState<string>("");
  const [findMatches, setFindMatches] = useState<PdfSearchMatch[]>([]);
  const [activeMatchIdx, setActiveMatchIdx] = useState<number>(0);
  const [searchingPdf, setSearchingPdf] = useState<boolean>(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const isProgrammaticScroll = useRef<boolean>(false);
  const onTotalPagesDetectedRef = useRef(onTotalPagesDetected);

  useEffect(() => {
    onTotalPagesDetectedRef.current = onTotalPagesDetected;
  }, [onTotalPagesDetected]);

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
      const cloned = arrayBuffer.slice(0);
      const pdfjsLib = await import("pdfjs-dist");
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

      const loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(arrayBuffer),
      });
      const doc = await loadingTask.promise;

      setPdfBytes(cloned);
      setPdfDoc(doc);
      setTotalPages(doc.numPages);
      onTotalPagesDetectedRef.current(doc.numPages);
      setHasPdf(true);
    } catch (err) {
      console.error("Failed to load PDF with pdfjs:", err);
      toast.error("Unable to render PDF document");
    } finally {
      setLoading(false);
    }
  }, []);

  // Load PDF from IndexedDB first, falling back to Cloudinary pdfUrl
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

  // Load persisted annotations (API first, IndexedDB fallback)
  useEffect(() => {
    let cancelled = false;

    async function loadAnnotations() {
      try {
        const localCached = await getPdfAnnotationsFromStorage(paperId);
        if (localCached && !cancelled) {
          setAnnotationsDoc(localCached);
        }

        const res = await fetch(`/api/v1/papers/${paperId}/annotations`);
        if (res.ok && !cancelled) {
          const json = await res.json();
          if (json?.data && Array.isArray(json.data.items)) {
            const serverDoc: PdfAnnotationDocument = {
              version: 1,
              pageRotations: json.data.pageRotations || {},
              items: json.data.items || [],
            };
            // Prefer non-empty local if server is empty, otherwise server
            if (
              serverDoc.items.length > 0 ||
              Object.keys(serverDoc.pageRotations).length > 0 ||
              !localCached
            ) {
              setAnnotationsDoc(serverDoc);
              await savePdfAnnotationsToStorage(paperId, serverDoc).catch(
                () => {}
              );
            }
          }
        }
      } catch {
        // Offline / unauthenticated fallback handled silently
      } finally {
        if (!cancelled) {
          setPast([]);
          setFuture([]);
          setHasUnsavedAnnotations(false);
        }
      }
    }

    loadAnnotations();
    return () => {
      cancelled = true;
    };
  }, [paperId]);

  // Helper to commit a new annotation document snapshot onto undo stack
  const commitDocChange = useCallback(
    (updater: (prev: PdfAnnotationDocument) => PdfAnnotationDocument) => {
      setAnnotationsDoc((prev) => {
        const next = updater(prev);
        setPast((p) => [...p.slice(-39), prev]);
        setFuture([]);
        setHasUnsavedAnnotations(true);
        savePdfAnnotationsToStorage(paperId, next).catch(() => {});
        return next;
      });
    },
    [paperId]
  );

  // Update text without flooding undo stack on every keystroke
  const handleUpdateAnnotation = useCallback(
    (updatedItem: PdfAnnotationItem) => {
      setAnnotationsDoc((prev) => {
        const next: PdfAnnotationDocument = {
          ...prev,
          items: prev.items.map((item) =>
            item.id === updatedItem.id ? updatedItem : item
          ),
        };
        setHasUnsavedAnnotations(true);
        savePdfAnnotationsToStorage(paperId, next).catch(() => {});
        return next;
      });
    },
    [paperId]
  );

  const handleAddAnnotation = useCallback(
    (item: PdfAnnotationItem) => {
      commitDocChange((prev) => ({
        ...prev,
        items: [...prev.items, item],
      }));
    },
    [commitDocChange]
  );

  const handleDeleteAnnotation = useCallback(
    (id: string) => {
      commitDocChange((prev) => ({
        ...prev,
        items: prev.items.filter((item) => item.id !== id),
      }));
    },
    [commitDocChange]
  );

  const handleClearPage = useCallback(() => {
    commitDocChange((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.pageNumber !== currentPage),
    }));
    toast.success(`Cleared annotations on page ${currentPage}`);
  }, [commitDocChange, currentPage]);

  const handleRotatePage = useCallback(() => {
    commitDocChange((prev) => {
      const key = String(currentPage);
      const nextRot = ((prev.pageRotations[key] || 0) + 90) % 360;
      const nextRotations = { ...prev.pageRotations };
      if (nextRot === 0) {
        delete nextRotations[key];
      } else {
        nextRotations[key] = nextRot;
      }
      return {
        ...prev,
        pageRotations: nextRotations,
      };
    });
  }, [commitDocChange, currentPage]);

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setAnnotationsDoc((current) => {
        setFuture((f) => [current, ...f]);
        savePdfAnnotationsToStorage(paperId, previous).catch(() => {});
        return previous;
      });
      setHasUnsavedAnnotations(true);
      return p.slice(0, -1);
    });
  }, [paperId]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const [nextDoc, ...rest] = f;
      setAnnotationsDoc((current) => {
        setPast((p) => [...p, current]);
        savePdfAnnotationsToStorage(paperId, nextDoc).catch(() => {});
        return nextDoc;
      });
      setHasUnsavedAnnotations(true);
      return rest;
    });
  }, [paperId]);

  // Save editable annotations to PostgreSQL
  const handleSaveAnnotations = useCallback(
    async (silent = false) => {
      setSavingAnnotations(true);
      try {
        await savePdfAnnotationsToStorage(paperId, annotationsDoc);
        const res = await fetch(`/api/v1/papers/${paperId}/annotations`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(annotationsDoc),
        });
        if (!res.ok) {
          throw new Error("Failed to sync annotations to server");
        }
        setHasUnsavedAnnotations(false);
        if (!silent) {
          toast.success("PDF markup saved");
        }
      } catch (err) {
        console.error("[RealPdfViewer] Save annotations failed:", err);
        if (!silent) {
          toast.error("Saved locally; server sync failed");
        }
      } finally {
        setSavingAnnotations(false);
      }
    },
    [paperId, annotationsDoc]
  );

  // Auto-save debounce after 2.5s of inactivity
  useEffect(() => {
    if (!hasUnsavedAnnotations || !hasPdf) return;
    const timer = setTimeout(() => {
      handleSaveAnnotations(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, [hasUnsavedAnnotations, hasPdf, handleSaveAnnotations]);

  // Smoothly scroll to target page
  const scrollToPage = useCallback(
    (targetPage: number) => {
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
    },
    [totalPages, onPageChange]
  );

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

  // Fit-to-width zoom calculation
  const handleFitWidth = useCallback(async () => {
    if (!pdfDoc || !containerRef.current) return;
    try {
      const page = await pdfDoc.getPage(currentPage);
      const rot =
        (page.rotate + (annotationsDoc.pageRotations[String(currentPage)] || 0)) %
        360;
      const vp = page.getViewport({ scale: 1, rotation: rot });
      const available = Math.max(300, containerRef.current.clientWidth - 48);
      const nextZoom = Math.min(
        200,
        Math.max(50, Math.round((available / vp.width) * 100))
      );
      setZoom(nextZoom);
    } catch {
      // Ignore fit-width errors
    }
  }, [pdfDoc, currentPage, annotationsDoc.pageRotations]);

  // Find-in-PDF across all pages
  useEffect(() => {
    if (!showFindBar || !pdfDoc) return;
    const q = findQuery.trim().toLowerCase();
    if (!q) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingPdf(true);
      try {
        const pdfjsLib = await import("pdfjs-dist");
        const matches: PdfSearchMatch[] = [];

        for (let p = 1; p <= pdfDoc.numPages; p++) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(p);
          const baseViewport = page.getViewport({
            scale: 1,
            rotation: page.rotate,
          });
          const tc = await page.getTextContent();
          for (const rawItem of tc.items) {
            if (!("str" in rawItem) || !rawItem.str) continue;
            if (rawItem.str.toLowerCase().includes(q)) {
              const tx = pdfjsLib.Util.transform(
                baseViewport.transform,
                rawItem.transform
              );
              const fontHeight = Math.max(8, Math.hypot(tx[2], tx[3]));
              const x = Math.max(0, Math.min(1, tx[4] / baseViewport.width));
              const y = Math.max(
                0,
                Math.min(1, (tx[5] - fontHeight * 0.85) / baseViewport.height)
              );
              const w = Math.min(1 - x, rawItem.width / baseViewport.width);
              const h = Math.min(
                1 - y,
                (fontHeight * 1.1) / baseViewport.height
              );
              if (w > 0 && h > 0) {
                matches.push({
                  pageNumber: p,
                  rect: { x, y, width: w, height: h },
                });
              }
            }
          }
        }

        if (!cancelled) {
          setFindMatches(matches);
          setActiveMatchIdx(0);
          if (matches.length > 0) {
            scrollToPage(matches[0].pageNumber);
          }
        }
      } catch (err) {
        console.error("[RealPdfViewer] Search failed:", err);
      } finally {
        if (!cancelled) setSearchingPdf(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [findQuery, showFindBar, pdfDoc, scrollToPage]);

  const jumpToMatch = (nextIdx: number) => {
    if (findMatches.length === 0) return;
    const wrapped = (nextIdx + findMatches.length) % findMatches.length;
    setActiveMatchIdx(wrapped);
    scrollToPage(findMatches[wrapped].pageNumber);
  };

  // Keyboard shortcuts scoped to PDF viewer (Ctrl+Z, Ctrl+Y, Ctrl+F, Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === "TEXTAREA" || target.tagName === "INPUT");
      const insideViewer = rootRef.current?.contains(target ?? null) ?? false;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f" && hasPdf) {
        if (insideViewer || !isEditingInput) {
          e.preventDefault();
          setShowFindBar(true);
          setTimeout(() => findInputRef.current?.focus(), 20);
        }
        return;
      }

      if (isEditingInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if (e.key === "Escape") {
        if (showFindBar) setShowFindBar(false);
        else if (activeTool !== "cursor") setActiveTool("cursor");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasPdf, showFindBar, activeTool, handleUndo, handleRedo]);

  // Handle local PDF file selection: render immediately + sync to Cloudinary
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
        toast.success("PDF uploaded and synced");
      }
    } catch (err) {
      console.error("[RealPdfViewer] Cloud PDF sync failed:", err);
      toast.error("Loaded locally; cloud sync failed");
    } finally {
      setUploadingPdf(false);
    }
  };

  // Bake annotations into PDF binary and save to paper (IndexedDB + Cloudinary)
  const handleSaveFlattenedPdf = async () => {
    if (!pdfBytes) return;
    setExportingPdf(true);
    try {
      const editedBytes = await exportAnnotatedPdfBytes(
        pdfBytes,
        annotationsDoc
      );
      const safeBytes = new Uint8Array(editedBytes.byteLength);
      safeBytes.set(editedBytes);
      const blob = new Blob([safeBytes.buffer], { type: "application/pdf" });
      await savePdfToStorage(paperId, blob, `${paperId}-edited.pdf`);

      const formData = new FormData();
      formData.append("file", blob, `${paperId}-edited.pdf`);
      const uploadRes = await fetch(`/api/v1/papers/${paperId}/pdf`, {
        method: "POST",
        body: formData,
      });

      // Clear overlay annotations after baking them into the PDF binary
      const cleared = EMPTY_PDF_ANNOTATIONS;
      setAnnotationsDoc(cleared);
      setPast([]);
      setFuture([]);
      setHasUnsavedAnnotations(false);
      await savePdfAnnotationsToStorage(paperId, cleared);
      await fetch(`/api/v1/papers/${paperId}/annotations`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleared),
      }).catch(() => {});

      await loadPdfFromData(safeBytes.buffer);

      if (uploadRes.ok) {
        queryClient.invalidateQueries({ queryKey: ["papers"] });
        queryClient.invalidateQueries({ queryKey: ["papers", paperId] });
        toast.success("Annotations baked & saved to paper PDF");
      } else {
        toast.success("Annotations baked into local PDF");
      }
    } catch (err) {
      console.error("[RealPdfViewer] Flatten PDF failed:", err);
      toast.error("Failed to flatten edits into PDF");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadEditedPdf = async () => {
    if (!pdfBytes) return;
    setExportingPdf(true);
    try {
      const editedBytes = await exportAnnotatedPdfBytes(
        pdfBytes,
        annotationsDoc
      );
      triggerPdfBlobDownload(editedBytes, `${paperId}-annotated.pdf`);
      toast.success("Downloaded annotated PDF");
    } catch (err) {
      console.error("[RealPdfViewer] Download PDF failed:", err);
      toast.error("Failed to export edited PDF");
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrintPdf = async () => {
    if (!pdfBytes) return;
    setExportingPdf(true);
    try {
      const editedBytes = await exportAnnotatedPdfBytes(
        pdfBytes,
        annotationsDoc
      );
      const safeBytes = new Uint8Array(editedBytes.byteLength);
      safeBytes.set(editedBytes);
      const blob = new Blob([safeBytes.buffer], { type: "application/pdf" });
      const blobUrl = URL.createObjectURL(blob);
      const iframe = document.createElement("iframe");
      iframe.style.display = "none";
      iframe.src = blobUrl;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
          URL.revokeObjectURL(blobUrl);
        }, 60_000);
      };
    } catch (err) {
      console.error("[RealPdfViewer] Print PDF failed:", err);
      toast.error("Failed to prepare document for printing");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSnipDone = async (blob: Blob, pageNumber: number) => {
    setActiveTool("cursor");
    setUploadingSnip(true);
    try {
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
      toast.error("Failed to upload snip");
    } finally {
      setUploadingSnip(false);
    }
  };

  const hasAnnotationsOnCurrentPage = annotationsDoc.items.some(
    (item) => item.pageNumber === currentPage
  );

  return (
    <div
      ref={rootRef}
      className="flex flex-col h-full bg-background border-r border-border overflow-hidden select-none relative"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Edge-Style PDF Editing & Navigation Toolbar */}
      <PdfAnnotationToolbar
        hasPdf={hasPdf}
        showThumbnails={showThumbnails}
        onToggleThumbnails={() => setShowThumbnails((v) => !v)}
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        highlightColor={highlightColor}
        onHighlightColorChange={setHighlightColor}
        highlightThickness={highlightThickness}
        onHighlightThicknessChange={setHighlightThickness}
        textOnlyHighlight={textOnlyHighlight}
        onTextOnlyHighlightChange={setTextOnlyHighlight}
        penColor={penColor}
        onPenColorChange={setPenColor}
        penThickness={penThickness}
        onPenThicknessChange={setPenThickness}
        textColor={textColor}
        onTextColorChange={setTextColor}
        textSize={textSize}
        onTextSizeChange={setTextSize}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClearPage={handleClearPage}
        hasAnnotationsOnPage={hasAnnotationsOnCurrentPage}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={scrollToPage}
        zoom={zoom}
        onZoomChange={setZoom}
        onFitWidth={handleFitWidth}
        onRotatePage={handleRotatePage}
        showFindBar={showFindBar}
        onToggleFindBar={() => {
          setShowFindBar((v) => {
            const next = !v;
            if (next) setTimeout(() => findInputRef.current?.focus(), 20);
            return next;
          });
        }}
        uploadingSnip={uploadingSnip}
        uploadingPdf={uploadingPdf}
        savingAnnotations={savingAnnotations}
        hasUnsavedAnnotations={hasUnsavedAnnotations}
        exportingPdf={exportingPdf}
        onSaveAnnotations={() => handleSaveAnnotations(false)}
        onSaveFlattenedPdf={handleSaveFlattenedPdf}
        onDownloadEditedPdf={handleDownloadEditedPdf}
        onPrintPdf={handlePrintPdf}
        onUploadClick={() => fileInputRef.current?.click()}
      />

      {/* Floating Find-in-PDF Bar (Ctrl+F) */}
      {showFindBar && hasPdf && (
        <div className="px-3 py-1.5 border-b border-border bg-card flex items-center justify-between gap-2 z-10">
          <div className="flex items-center gap-2 flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <input
              ref={findInputRef}
              type="text"
              value={findQuery}
              onChange={(e) => {
                const next = e.target.value;
                setFindQuery(next);
                if (!next.trim()) {
                  setFindMatches([]);
                  setActiveMatchIdx(0);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  jumpToMatch(e.shiftKey ? activeMatchIdx - 1 : activeMatchIdx + 1);
                } else if (e.key === "Escape") {
                  setShowFindBar(false);
                }
              }}
              placeholder="Find in PDF..."
              className="flex-1 bg-transparent text-xs outline-none text-foreground placeholder:text-muted-foreground/60"
            />
            {searchingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
            ) : (
              findQuery.trim() && (
                <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                  {findMatches.length > 0
                    ? `${activeMatchIdx + 1}/${findMatches.length}`
                    : "0/0"}
                </span>
              )
            )}
          </div>
          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={findMatches.length === 0}
              onClick={() => jumpToMatch(activeMatchIdx - 1)}
              className="h-6 w-6 p-0 cursor-pointer"
              title="Previous match"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={findMatches.length === 0}
              onClick={() => jumpToMatch(activeMatchIdx + 1)}
              className="h-6 w-6 p-0 cursor-pointer"
              title="Next match"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                setShowFindBar(false);
                setFindMatches([]);
              }}
              className="h-6 w-6 p-0 cursor-pointer"
              title="Close Find"
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Active Tool Hint Strip */}
      {hasPdf && activeTool !== "cursor" && (
        <div className="px-3 py-1 border-b border-border/70 bg-primary/5 text-[11px] text-muted-foreground flex items-center justify-between gap-2 shrink-0">
          <span>
            {activeTool === "text" &&
              "Text mode: Click anywhere on a PDF page to place a text box, type, and click outside to finish. Drag to move or double-click to edit."}
            {activeTool === "highlight" &&
              (textOnlyHighlight
                ? "Highlight (Text-only): Drag across text on the page to highlight lines cleanly."
                : "Highlight (Freehand): Drag anywhere on the page to highlight.")}
            {activeTool === "draw" &&
              "Draw mode: Drag on the page to write or sketch freehand."}
            {activeTool === "eraser" &&
              "Eraser mode: Click or drag over any stroke, highlight, or text box to erase it."}
            {activeTool === "snip" &&
              "Snip mode: Drag a rectangle around a question or diagram to insert it into your notes."}
          </span>
          <button
            type="button"
            onClick={() => setActiveTool("cursor")}
            className="text-[10px] font-medium text-primary hover:underline shrink-0 cursor-pointer"
          >
            Done (Esc)
          </button>
        </div>
      )}

      {/* Main Split: Optional Thumbnails Drawer + Continuous Scroll Pages */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {showThumbnails && hasPdf && pdfDoc && (
          <PdfThumbnailsSidebar
            pdfDoc={pdfDoc}
            totalPages={totalPages}
            currentPage={currentPage}
            pageRotations={annotationsDoc.pageRotations}
            annotations={annotationsDoc.items}
            onSelectPage={scrollToPage}
          />
        )}

        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-auto bg-neutral-900/60 p-2 sm:p-6 flex flex-col items-center gap-4"
        >
          {loading ? (
            <div className="flex flex-col items-center justify-center p-16 text-muted-foreground space-y-3 my-auto">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-xs">Loading PDF document...</p>
            </div>
          ) : hasPdf && pdfDoc ? (
            Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
              (pageNum) => {
                const pageMatches = findMatches
                  .map((m, globalIdx) => ({ ...m, globalIdx }))
                  .filter((m) => m.pageNumber === pageNum);
                const activeLocalIdx = pageMatches.findIndex(
                  (m) => m.globalIdx === activeMatchIdx
                );

                return (
                  <PdfPageCanvas
                    key={pageNum}
                    pdfDoc={pdfDoc}
                    pageNumber={pageNum}
                    zoom={zoom}
                    userRotation={
                      annotationsDoc.pageRotations[String(pageNum)] || 0
                    }
                    activeTool={activeTool}
                    highlightColor={highlightColor}
                    highlightThickness={highlightThickness}
                    textOnlyHighlight={textOnlyHighlight}
                    penColor={penColor}
                    penThickness={penThickness}
                    textColor={textColor}
                    textSize={textSize}
                    annotations={annotationsDoc.items.filter(
                      (a) => a.pageNumber === pageNum
                    )}
                    searchMatches={pageMatches.map((m) => m.rect)}
                    activeSearchMatchIndex={
                      activeLocalIdx >= 0 ? activeLocalIdx : null
                    }
                    registerPageRef={registerPageRef}
                    onAddAnnotation={handleAddAnnotation}
                    onUpdateAnnotation={handleUpdateAnnotation}
                    onDeleteAnnotation={handleDeleteAnnotation}
                    onSnipDone={handleSnipDone}
                  />
                );
              }
            )
          ) : (
            <EmptyState
              icon={Upload}
              title="No PDF Uploaded Yet"
              description="Upload your official Previous Year Question paper (.pdf). SolveDesk will render every printed page with full highlighting, drawing, text notes, and snipping."
              action={
                <Button
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-2 font-semibold text-xs cursor-pointer"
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
    </div>
  );
}
