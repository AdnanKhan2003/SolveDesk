"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { ChevronDown, ChevronUp, Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiClient, type ApiResponseEnvelope } from "@/lib/axios";
import {
  DRAW_COLORS,
  HIGHLIGHT_COLORS,
  MAX_ANNOTATION_ITEMS,
  TEXT_COLORS,
  type NormalizedRect,
  type PdfAnnotationDocument,
  type PdfAnnotationItem,
  type PdfTool,
} from "./pdf-editor-types";
import { PdfAnnotationToolbar } from "./pdf-annotation-toolbar";
import { PdfPageCanvas, type ToolSettings } from "./pdf-page-canvas";
import { PdfThumbnailsSidebar } from "./pdf-thumbnails-sidebar";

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
  // the uploaded file being shown; include it in the key so a replaced PDF opens fresh
  fileVersion: number;
  // used for the downloaded file name
  title?: string;
  // shows saved annotations but hides every editing and saving control
  readOnly?: boolean;
  // page to open at, clamped to the document
  initialPage?: number;
  onSnip?: (snip: SnipResult) => Promise<void>;
}

interface SearchMatch {
  pageNumber: number;
  rect: NormalizedRect;
}

interface History {
  doc: PdfAnnotationDocument;
  past: PdfAnnotationDocument[];
  future: PdfAnnotationDocument[];
}

const PAGE_GAP = 16;
const SIDE_PADDING = 32;
const SNIP_TARGET_WIDTH = 2000;
const MAX_SNIP_BYTES = 5 * 1024 * 1024;
const UNDO_LIMIT = 50;
const AUTOSAVE_MS = 2500;
const MAX_SEARCH_MATCHES = 2000;
const EMPTY_DOC: PdfAnnotationDocument = { version: 1, items: [] };
const NO_ITEMS: PdfAnnotationItem[] = [];
const NO_RECTS: NormalizedRect[] = [];

const DEFAULT_SETTINGS: ToolSettings = {
  highlightColor: HIGHLIGHT_COLORS[0].value,
  highlightThickness: 18,
  textOnlyHighlight: false,
  penColor: DRAW_COLORS[0],
  penThickness: 2.5,
  textColor: TEXT_COLORS[0],
  textSize: 14,
};

const TOOL_HINTS: Partial<Record<PdfTool, string>> = {
  draw: "Draw: drag on a page to write or sketch.",
  eraser: "Eraser: click or drag over a stroke, highlight or text box.",
  text: "Text: click a page to place a text box. Drag to move, double-click to edit.",
  snip: "Snip: drag a box around a question or diagram to add it to your notes.",
};

const annotationsUrl = (resourceId: string) => `/resources/${encodeURIComponent(resourceId)}/annotations`;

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

async function searchPdf(doc: PDFDocumentProxy, query: string, isCancelled: () => boolean): Promise<SearchMatch[]> {
  const pdfjs = await import("pdfjs-dist");
  const matches: SearchMatch[] = [];
  for (let p = 1; p <= doc.numPages && matches.length < MAX_SEARCH_MATCHES; p++) {
    if (isCancelled()) return matches;
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    for (const item of content.items) {
      if (!("str" in item) || !item.str.toLowerCase().includes(query)) continue;
      const tx = pdfjs.Util.transform(viewport.transform, item.transform);
      const fontHeight = Math.max(8, Math.hypot(tx[2], tx[3]));
      const x = Math.max(0, Math.min(1, tx[4] / viewport.width));
      const y = Math.max(0, Math.min(1, (tx[5] - fontHeight * 0.85) / viewport.height));
      const width = Math.min(1 - x, item.width / viewport.width);
      const height = Math.min(1 - y, (fontHeight * 1.1) / viewport.height);
      if (width > 0 && height > 0) matches.push({ pageNumber: p, rect: { x, y, width, height } });
    }
  }
  return matches;
}

const errorText = (err: unknown, fallback: string) => (err as { message?: string } | null)?.message || fallback;

export function PdfViewer({ resourceId, fileVersion, title, readOnly = false, initialPage, onSnip }: PdfViewerProps) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [baseSize, setBaseSize] = useState<{ width: number; height: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const [containerWidth, setContainerWidth] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [tool, setTool] = useState<PdfTool>("cursor");
  const [settings, setSettings] = useState<ToolSettings>(DEFAULT_SETTINGS);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [snipBusy, setSnipBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [annotationsState, setAnnotationsState] = useState<"loading" | "ready" | "error" | "replaced">("loading");
  const [history, setHistory] = useState<History>({ doc: EMPTY_DOC, past: [], future: [] });
  // the document last confirmed by the server; anything else is unsaved
  const [savedDoc, setSavedDoc] = useState<PdfAnnotationDocument>(EMPTY_DOC);
  const [saving, setSaving] = useState(false);
  const [failedDoc, setFailedDoc] = useState<PdfAnnotationDocument | null>(null);

  const [showFindBar, setShowFindBar] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [matches, setMatches] = useState<SearchMatch[]>([]);
  const [activeMatch, setActiveMatch] = useState(0);
  const [searching, setSearching] = useState(false);
  const findInputRef = useRef<HTMLInputElement>(null);

  const annotations = history.doc;
  const dirty = annotationsState === "ready" && annotations !== savedDoc;
  const canAnnotate = !readOnly && annotationsState === "ready";
  const showSnip = Boolean(onSnip) && !readOnly;
  const activeTool: PdfTool = tool === "snip" ? (showSnip ? "snip" : "cursor") : canAnnotate ? tool : "cursor";

  useEffect(() => {
    let cancelled = false;
    let task: PDFDocumentLoadingTask | null = null;

    (async () => {
      try {
        const [pdfjs, data] = await Promise.all([loadPdfJs(), fetchPdf(resourceId)]);
        if (cancelled) return;
        task = pdfjs.getDocument({
          data: new Uint8Array(data),
          // filled by scripts/copy-pdfjs-assets.mjs; without the decoders, many scanned pages render blank
          wasmUrl: "/pdfjs/wasm/",
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
        });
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
    let cancelled = false;
    apiClient
      .get<unknown, ApiResponseEnvelope<PdfAnnotationDocument>>(annotationsUrl(resourceId))
      .then((res) => {
        if (cancelled) return;
        const loaded = res.data?.items ? res.data : EMPTY_DOC;
        setHistory({ doc: loaded, past: [], future: [] });
        setSavedDoc(loaded);
        setAnnotationsState("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        // editing stays off so an empty document can never overwrite annotations we failed to read
        setAnnotationsState("error");
        setNotice(errorText(err, "Could not load your annotations"));
      });
    return () => {
      cancelled = true;
    };
  }, [resourceId]);

  // latest values for the save call and the unmount flush, which run outside render
  const latest = useRef({ doc: annotations, saved: savedDoc, canAnnotate });
  useEffect(() => {
    latest.current = { doc: annotations, saved: savedDoc, canAnnotate };
  });

  const save = useCallback(async () => {
    const snapshot = latest.current.doc;
    setSaving(true);
    try {
      await apiClient.put(annotationsUrl(resourceId), { fileVersion, document: snapshot });
      setSavedDoc(snapshot);
      setFailedDoc(null);
    } catch (err) {
      setFailedDoc(snapshot);
      // these annotations belong to the old file, so editing and saving stop here
      if ((err as { statusCode?: number } | null)?.statusCode === 409) setAnnotationsState("replaced");
      setNotice(errorText(err, "Could not save your annotations"));
    } finally {
      setSaving(false);
    }
  }, [resourceId, fileVersion]);

  // autosave after a pause; a failed save waits for the next change or a manual save
  useEffect(() => {
    if (!dirty || saving || !canAnnotate || failedDoc === annotations) return;
    const timer = setTimeout(() => void save(), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [dirty, saving, canAnnotate, failedDoc, annotations, save]);

  // switching PDFs unmounts the viewer; don't drop changes the autosave hadn't sent yet
  useEffect(() => {
    return () => {
      const { doc: pending, saved, canAnnotate: editable } = latest.current;
      if (editable && pending !== saved) {
        void apiClient.put(annotationsUrl(resourceId), { fileVersion, document: pending }).catch(() => {});
      }
    };
  }, [resourceId, fileVersion]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const commit = useCallback((change: (doc: PdfAnnotationDocument) => PdfAnnotationDocument) => {
    setHistory((h) => {
      const next = change(h.doc);
      if (next === h.doc) return h;
      return { doc: next, past: [...h.past.slice(-(UNDO_LIMIT - 1)), h.doc], future: [] };
    });
  }, []);

  const handleAdd = useCallback(
    (item: PdfAnnotationItem) => {
      if (annotations.items.length >= MAX_ANNOTATION_ITEMS) {
        setNotice(`You can add up to ${MAX_ANNOTATION_ITEMS} annotations to one PDF`);
        return;
      }
      commit((d) => ({ ...d, items: [...d.items, item] }));
    },
    [annotations.items.length, commit]
  );

  const handleUpdate = useCallback(
    (item: PdfAnnotationItem, withHistory: boolean) => {
      const change = (d: PdfAnnotationDocument) => ({ ...d, items: d.items.map((i) => (i.id === item.id ? item : i)) });
      if (withHistory) commit(change);
      else setHistory((h) => ({ ...h, doc: change(h.doc) }));
    },
    [commit]
  );

  const handleDelete = useCallback(
    (id: string) =>
      commit((d) => (d.items.some((i) => i.id === id) ? { ...d, items: d.items.filter((i) => i.id !== id) } : d)),
    [commit]
  );

  const undo = useCallback(
    () =>
      setHistory((h) =>
        h.past.length ? { doc: h.past[h.past.length - 1], past: h.past.slice(0, -1), future: [h.doc, ...h.future] } : h
      ),
    []
  );

  const redo = useCallback(
    () => setHistory((h) => (h.future.length ? { doc: h.future[0], past: [...h.past, h.doc], future: h.future.slice(1) } : h)),
    []
  );

  const clearPage = () => commit((d) => ({ ...d, items: d.items.filter((i) => i.pageNumber !== currentPage) }));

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

  // scrolls so that a spot on a page (y as a fraction of its height) sits a third of the way down the view
  const scrollToSpot = useCallback(
    (pageNumber: number, y = 0, behavior: ScrollBehavior = "smooth") => {
      const page = scrollEl?.querySelector<HTMLElement>(`[data-page="${pageNumber}"]`);
      if (!scrollEl || !page) return;
      const top = y ? page.offsetTop + y * page.offsetHeight - scrollEl.clientHeight / 3 : page.offsetTop - PAGE_GAP;
      scrollEl.scrollTo({ top: Math.max(0, top), behavior });
    },
    [scrollEl]
  );

  // depends on "laid out", not on the scale, so zooming or resizing never jumps back
  const laidOut = scale > 0;
  useEffect(() => {
    const pages = scrollEl?.firstElementChild;
    if (!doc || !laidOut || !initialPage || !pages) return;
    const page = Math.min(Math.max(1, initialPage), doc.numPages);
    // neighbouring pages change height once rendered, so hold the page in place until the first user input
    const observer = new ResizeObserver(() => scrollToSpot(page, 0, "instant"));
    observer.observe(pages);
    const release = () => observer.disconnect();
    const inputs = ["wheel", "pointerdown", "touchstart", "keydown"];
    inputs.forEach((type) => window.addEventListener(type, release, { capture: true, passive: true }));
    return () => {
      release();
      inputs.forEach((type) => window.removeEventListener(type, release, { capture: true }));
    };
  }, [doc, laidOut, initialPage, scrollEl, scrollToSpot]);

  useEffect(() => {
    const q = findQuery.trim().toLowerCase();
    if (!showFindBar || !doc || !q) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchPdf(doc, q, () => cancelled);
        if (cancelled) return;
        setMatches(found);
        setActiveMatch(0);
        if (found[0]) scrollToSpot(found[0].pageNumber, found[0].rect.y || 0.001);
      } catch (err) {
        console.error("PDF search failed", err);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [findQuery, showFindBar, doc, scrollToSpot]);

  const jumpToMatch = (index: number) => {
    if (matches.length === 0) return;
    const wrapped = (index + matches.length) % matches.length;
    setActiveMatch(wrapped);
    scrollToSpot(matches[wrapped].pageNumber, matches[wrapped].rect.y || 0.001);
  };

  const openFindBar = () => {
    setShowFindBar(true);
    setTimeout(() => findInputRef.current?.focus(), 20);
  };

  const closeFindBar = () => {
    setShowFindBar(false);
    setMatches([]);
  };

  // shortcuts only apply while focus is inside the viewer, so notes and the rest of the page keep theirs
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const typing = target.tagName === "TEXTAREA" || target.tagName === "INPUT";
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === "f" && doc) {
      e.preventDefault();
      openFindBar();
    } else if (typing) {
      return;
    } else if (mod && canAnnotate && (key === "z" || key === "y")) {
      e.preventDefault();
      if (key === "y" || e.shiftKey) redo();
      else undo();
    } else if (e.key === "Escape") {
      if (showFindBar) closeFindBar();
      else setTool("cursor");
    }
  };

  const handleSnip = useCallback(
    async (pageNumber: number, rect: SnipRect) => {
      if (!doc || !onSnip) return;
      setSnipBusy(true);
      setNotice(null);
      try {
        const blob = await renderSnip(doc, pageNumber, rect);
        await onSnip({ blob, page: pageNumber, rect });
        setTool("cursor");
      } catch (err) {
        setNotice(errorText(err, "Could not save the snip"));
      } finally {
        setSnipBusy(false);
      }
    },
    [doc, onSnip]
  );

  const handleDownload = async () => {
    setExporting(true);
    setNotice(null);
    try {
      // pdf.js took ownership of the first copy, so fetch the original again
      const [{ exportAnnotatedPdfBytes, downloadPdfBytes }, source] = await Promise.all([
        import("./pdf-export"),
        fetchPdf(resourceId),
      ]);
      const bytes = await exportAnnotatedPdfBytes(source, annotations);
      const base = (title || "document").replace(/[^\w\- ]+/g, "").trim() || "document";
      downloadPdfBytes(bytes, `${base} (annotated).pdf`);
    } catch (err) {
      setNotice(errorText(err, "Could not create the annotated PDF"));
    } finally {
      setExporting(false);
    }
  };

  const itemsByPage = useMemo(() => {
    const map = new Map<number, PdfAnnotationItem[]>();
    for (const item of annotations.items) {
      const list = map.get(item.pageNumber);
      if (list) list.push(item);
      else map.set(item.pageNumber, [item]);
    }
    return map;
  }, [annotations]);

  const matchesByPage = useMemo(() => {
    const map = new Map<number, { rects: NormalizedRect[]; start: number }>();
    matches.forEach((m, idx) => {
      const entry = map.get(m.pageNumber);
      if (entry) entry.rects.push(m.rect);
      else map.set(m.pageNumber, { rects: [m.rect], start: idx });
    });
    return map;
  }, [matches]);

  const annotatedPages = useMemo(() => new Set(itemsByPage.keys()), [itemsByPage]);
  const hint =
    activeTool === "highlight"
      ? settings.textOnlyHighlight
        ? "Highlight (text only): drag across text to highlight whole lines."
        : "Highlight: drag anywhere on a page."
      : TOOL_HINTS[activeTool];

  return (
    <div className="flex flex-col h-full min-h-0 bg-background outline-none" tabIndex={-1} onKeyDown={handleKeyDown}>
      <PdfAnnotationToolbar
        ready={Boolean(doc)}
        pageLabel={doc ? `${currentPage} / ${doc.numPages}` : "PDF"}
        canAnnotate={canAnnotate}
        showThumbnails={showThumbnails}
        onToggleThumbnails={() => setShowThumbnails((v) => !v)}
        tool={activeTool}
        onSelectTool={(next) => {
          setTool(next);
          setNotice(null);
        }}
        settings={settings}
        onSettingsChange={(patch) => setSettings((s) => ({ ...s, ...patch }))}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={undo}
        onRedo={redo}
        currentPage={currentPage}
        hasAnnotationsOnPage={itemsByPage.has(currentPage)}
        onClearPage={clearPage}
        showSnip={showSnip}
        snipBusy={snipBusy}
        zoom={zoom}
        onZoomChange={setZoom}
        showFindBar={showFindBar}
        onToggleFindBar={() => (showFindBar ? closeFindBar() : openFindBar())}
        dirty={dirty}
        saving={saving}
        onSave={() => void save()}
        exporting={exporting}
        onDownload={() => void handleDownload()}
      />

      {showFindBar && doc && (
        <div className="px-3 py-1.5 border-b border-border bg-card flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-0 max-w-sm">
            <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <input
              ref={findInputRef}
              type="text"
              aria-label="Find in PDF"
              value={findQuery}
              onChange={(e) => {
                setFindQuery(e.target.value);
                if (!e.target.value.trim()) {
                  setMatches([]);
                  setActiveMatch(0);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  jumpToMatch(e.shiftKey ? activeMatch - 1 : activeMatch + 1);
                } else if (e.key === "Escape") {
                  closeFindBar();
                }
              }}
              placeholder="Find in PDF..."
              className="flex-1 min-w-0 bg-transparent text-xs outline-none text-foreground placeholder:text-muted-foreground/60"
            />
            {searching ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
            ) : (
              findQuery.trim() && (
                <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                  {matches.length > 0 ? `${activeMatch + 1}/${matches.length}` : "0/0"}
                </span>
              )
            )}
          </div>
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={matches.length === 0}
              onClick={() => jumpToMatch(activeMatch - 1)}
              title="Previous match"
              aria-label="Previous match"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={matches.length === 0}
              onClick={() => jumpToMatch(activeMatch + 1)}
              title="Next match"
              aria-label="Next match"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </Button>
            <Button variant="ghost" size="icon-xs" onClick={closeFindBar} title="Close find" aria-label="Close find">
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      {hint && doc && (
        <div className="px-3 py-1 border-b border-border/70 bg-primary/5 text-[11px] text-muted-foreground flex items-center justify-between gap-2 shrink-0">
          <span>{hint}</span>
          <button
            type="button"
            onClick={() => setTool("cursor")}
            className="text-[10px] font-medium text-primary hover:underline shrink-0 cursor-pointer"
          >
            Done (Esc)
          </button>
        </div>
      )}

      {notice && (
        <div className="px-3 py-1.5 text-xs text-destructive bg-destructive/10 border-b border-border flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="shrink-0 cursor-pointer">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {showThumbnails && doc && (
          <PdfThumbnailsSidebar
            doc={doc}
            currentPage={currentPage}
            annotatedPages={annotatedPages}
            onSelectPage={(page) => scrollToSpot(page)}
          />
        )}

        <div
          ref={setScrollEl}
          onScroll={handleScroll}
          className="relative flex-1 min-w-0 min-h-0 overflow-auto bg-muted/40 dark:bg-neutral-900/60"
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
              {Array.from({ length: doc.numPages }, (_, i) => {
                const pageNumber = i + 1;
                const pageMatches = matchesByPage.get(pageNumber);
                const local = pageMatches ? activeMatch - pageMatches.start : -1;
                return (
                  <PdfPageCanvas
                    key={pageNumber}
                    doc={doc}
                    pageNumber={pageNumber}
                    scale={scale}
                    estimate={{ width: baseSize.width * scale, height: baseSize.height * scale }}
                    root={scrollEl}
                    tool={snipBusy ? "cursor" : activeTool}
                    settings={settings}
                    annotations={itemsByPage.get(pageNumber) ?? NO_ITEMS}
                    searchMatches={pageMatches?.rects ?? NO_RECTS}
                    activeMatch={pageMatches && local >= 0 && local < pageMatches.rects.length ? local : null}
                    onAdd={handleAdd}
                    onUpdate={handleUpdate}
                    onDelete={handleDelete}
                    onSnip={handleSnip}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
