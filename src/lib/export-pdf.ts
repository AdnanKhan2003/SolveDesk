"use client";

import { jsPDF } from "jspdf";
import html2canvas from "html2canvas-pro";
import katex from "katex";
import { Marked, type Tokens } from "marked";
import type {
  CourseExportPayload,
  SubjectExportPayload,
} from "./export-backup";

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "solvedesk-export"
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeImageUrl(url: string): string {
  const trimmed = url.trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  return "";
}

function createPdfMarkdownRenderer(): Marked {
  const m = new Marked({ gfm: true, breaks: false });

  m.use({
    extensions: [
      {
        name: "blockMath",
        level: "block",
        start(src: string) {
          return src.indexOf("$$");
        },
        tokenizer(src: string) {
          const match = src.match(/^\$\$([\s\S]+?)\$\$/);
          if (!match) return undefined;
          return {
            type: "blockMath",
            raw: match[0],
            text: match[1].trim(),
          };
        },
        renderer(token) {
          const latex = String((token as Tokens.Generic).text || "");
          try {
            return `<div class="sd-pdf-math-block">${katex.renderToString(
              latex,
              { displayMode: true, throwOnError: false }
            )}</div>`;
          } catch {
            return `<pre class="sd-pdf-code">${escapeHtml(latex)}</pre>`;
          }
        },
      },
      {
        name: "inlineMath",
        level: "inline",
        start(src: string) {
          return src.indexOf("$");
        },
        tokenizer(src: string) {
          const match = src.match(/^\$([^$\n]+?)\$(?!\$)/);
          if (!match) return undefined;
          return {
            type: "inlineMath",
            raw: match[0],
            text: match[1].trim(),
          };
        },
        renderer(token) {
          const latex = String((token as Tokens.Generic).text || "");
          try {
            return katex.renderToString(latex, {
              displayMode: false,
              throwOnError: false,
            });
          } catch {
            return escapeHtml(`$${latex}$`);
          }
        },
      },
    ],
    renderer: {
      image({ href, text }) {
        const safeSrc = sanitizeImageUrl(href || "");
        if (!safeSrc) return "";
        return `<div class="sd-pdf-img-wrap"><img src="${escapeHtml(
          safeSrc
        )}" alt="${escapeHtml(
          text || "Attachment"
        )}" crossorigin="anonymous" /></div>`;
      },
      link({ href, text }) {
        return `<span class="sd-pdf-link">${text || escapeHtml(href || "")}</span>`;
      },
    },
  });

  return m;
}

const pdfMarkdown = createPdfMarkdownRenderer();

function renderMarkdownToSafeHtml(markdown: string): string {
  if (!markdown.trim()) return "";
  return pdfMarkdown.parse(markdown) as string;
}

function renderSubjectHtmlSection(subject: SubjectExportPayload): string {
  const parts: string[] = [];
  const codePart = subject.subjectCode
    ? ` <span class="sd-pdf-badge">${escapeHtml(subject.subjectCode)}</span>`
    : "";

  parts.push(
    `<section class="sd-pdf-section"><h1>${escapeHtml(
      subject.subjectName
    )}${codePart}</h1>`
  );

  if (subject.notesMarkdown.trim()) {
    parts.push(`<h2>General Notes</h2>`);
    parts.push(renderMarkdownToSafeHtml(subject.notesMarkdown));
  }

  if (subject.topicNotes.length > 0) {
    parts.push(`<h2>Units &amp; Topic Notes</h2>`);
    for (const topic of subject.topicNotes) {
      parts.push(
        `<h3>${escapeHtml(topic.unitName || "General")} — ${escapeHtml(
          topic.title
        )}</h3>`
      );
      if (topic.contentMarkdown.trim()) {
        parts.push(renderMarkdownToSafeHtml(topic.contentMarkdown));
      } else {
        parts.push(`<p class="sd-pdf-muted">No notes recorded yet.</p>`);
      }
    }
  }

  if (subject.lmrMarkdown.trim()) {
    parts.push(`<h2>Last Minute Revision (LMR)</h2>`);
    parts.push(renderMarkdownToSafeHtml(subject.lmrMarkdown));
  }

  if (subject.formulas.length > 0) {
    parts.push(`<h2>Formulas (${subject.formulas.length})</h2>`);
    for (const f of subject.formulas) {
      const rendered = katex.renderToString(f.latexFormula, {
        displayMode: true,
        throwOnError: false,
      });
      parts.push(
        `<div class="sd-pdf-formula-card"><div class="sd-pdf-formula-title">${escapeHtml(
          f.title
        )}</div><div class="sd-pdf-math-block">${rendered}</div>${
          f.description?.trim()
            ? `<div class="sd-pdf-muted">${escapeHtml(
                f.description.trim()
              )}</div>`
            : ""
        }</div>`
      );
    }
  }

  if (subject.papers && subject.papers.length > 0) {
    parts.push(
      `<h2>Linked Question Papers (${subject.papers.length})</h2><ul>`
    );
    for (const p of subject.papers) {
      const solvedLabel =
        p.totalQuestions > 0
          ? `${p.solvedCount ?? 0}/${p.totalQuestions} solved`
          : `${p.solvedCount ?? 0} solved`;
      parts.push(
        `<li><strong>${escapeHtml(p.title)}</strong> (${escapeHtml(
          p.examYear
        )}) — ${solvedLabel}</li>`
      );
    }
    parts.push(`</ul>`);
  }

  parts.push(`</section>`);
  return parts.join("");
}

/**
 * Renders HTML inside an off-screen white-paper A4 container, waits for KaTeX fonts & images,
 * captures via html2canvas-pro, and paginates cleanly into an A4 jsPDF download.
 */
async function renderHtmlToPdfDownload(options: {
  title: string;
  subtitle?: string;
  bodyHtml: string;
  filename: string;
}): Promise<string> {
  const pageWidthPx = 794; // ~210mm at 96 DPI
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-12000px";
  host.style.top = "0";
  host.style.width = `${pageWidthPx}px`;
  host.style.background = "#ffffff";
  host.style.color = "#111827";
  host.style.zIndex = "-1";

  host.innerHTML = `
    <style>
      .sd-pdf-root {
        width: ${pageWidthPx}px;
        padding: 44px 48px;
        background: #ffffff;
        color: #111827;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13px;
        line-height: 1.65;
        box-sizing: border-box;
      }
      .sd-pdf-header {
        border-bottom: 2px solid #e5e7eb;
        padding-bottom: 14px;
        margin-bottom: 20px;
      }
      .sd-pdf-title {
        font-size: 22px;
        font-weight: 700;
        color: #0f172a;
        margin: 0 0 4px;
      }
      .sd-pdf-subtitle {
        font-size: 12px;
        color: #64748b;
        margin: 0;
      }
      .sd-pdf-root h1 { font-size: 18px; font-weight: 700; color: #0f172a; margin: 18px 0 8px; }
      .sd-pdf-root h2 { font-size: 15px; font-weight: 700; color: #1e293b; margin: 16px 0 6px; border-bottom: 1px solid #f1f5f9; padding-bottom: 3px; }
      .sd-pdf-root h3 { font-size: 13.5px; font-weight: 700; color: #334155; margin: 12px 0 4px; }
      .sd-pdf-root p { margin: 0 0 9px; }
      .sd-pdf-root ul { margin: 0 0 10px; padding-left: 22px; list-style-type: disc; }
      .sd-pdf-root ol { margin: 0 0 10px; padding-left: 22px; list-style-type: decimal; }
      .sd-pdf-root li { margin: 3px 0; }
      .sd-pdf-root blockquote {
        margin: 10px 0;
        padding: 6px 12px;
        border-left: 3px solid #6366f1;
        background: #f8fafc;
        color: #475569;
        font-style: italic;
      }
      .sd-pdf-root code {
        background: #f1f5f9;
        color: #1d4ed8;
        padding: 1px 5px;
        border-radius: 4px;
        font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
        font-size: 11.5px;
      }
      .sd-pdf-root pre {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        padding: 10px 12px;
        margin: 10px 0;
        overflow-x: hidden;
        white-space: pre-wrap;
        word-break: break-word;
      }
      .sd-pdf-root pre code {
        background: transparent;
        color: #0f172a;
        padding: 0;
      }
      .sd-pdf-root table {
        width: 100%;
        border-collapse: collapse;
        margin: 12px 0;
        font-size: 12px;
      }
      .sd-pdf-root th, .sd-pdf-root td {
        border: 1px solid #cbd5e1;
        padding: 6px 9px;
        text-align: left;
      }
      .sd-pdf-root th {
        background: #f1f5f9;
        font-weight: 600;
      }
      .sd-pdf-root hr {
        border: none;
        border-top: 1px solid #e2e8f0;
        margin: 14px 0;
      }
      .sd-pdf-math-block {
        margin: 10px 0;
        padding: 8px 12px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        text-align: center;
      }
      .sd-pdf-formula-card {
        margin: 10px 0;
        padding: 10px 12px;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        background: #ffffff;
      }
      .sd-pdf-formula-title {
        font-size: 12.5px;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: 4px;
      }
      .sd-pdf-img-wrap {
        margin: 10px 0;
        padding: 6px;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        display: inline-block;
        max-width: 100%;
      }
      .sd-pdf-img-wrap img {
        max-width: 100%;
        height: auto;
        display: block;
      }
      .sd-pdf-badge {
        display: inline-block;
        font-size: 11px;
        font-family: ui-monospace, Consolas, monospace;
        background: #f1f5f9;
        color: #475569;
        border: 1px solid #cbd5e1;
        padding: 1px 6px;
        border-radius: 4px;
        margin-left: 6px;
      }
      .sd-pdf-muted {
        color: #64748b;
        font-size: 11.5px;
      }
      .sd-pdf-link {
        color: #2563eb;
        text-decoration: underline;
      }
    </style>
    <div class="sd-pdf-root">
      <div class="sd-pdf-header">
        <div class="sd-pdf-title">${escapeHtml(options.title)}</div>
        ${
          options.subtitle
            ? `<p class="sd-pdf-subtitle">${escapeHtml(options.subtitle)}</p>`
            : ""
        }
      </div>
      ${options.bodyHtml}
    </div>
  `;

  document.body.appendChild(host);

  try {
    if ("fonts" in document) {
      await document.fonts.ready;
    }

    const imgs = Array.from(host.querySelectorAll("img"));
    await Promise.all(
      imgs.map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete) return resolve();
            img.onload = () => resolve();
            img.onerror = () => resolve();
          })
      )
    );

    const rootEl = host.querySelector(".sd-pdf-root") as HTMLElement;
    const canvas = await html2canvas(rootEl, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
    });

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    const pageWidthMm = pdf.internal.pageSize.getWidth();
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const footerHeightMm = 10;
    const printableHeightMm = pageHeightMm - footerHeightMm;

    const pxPerMm = canvas.width / pageWidthMm;
    const sliceHeightPx = Math.floor(printableHeightMm * pxPerMm);
    const totalPages = Math.max(1, Math.ceil(canvas.height / sliceHeightPx));

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      if (pageIdx > 0) pdf.addPage();

      const sy = pageIdx * sliceHeightPx;
      const sh = Math.min(sliceHeightPx, canvas.height - sy);

      const pageCanvas = document.createElement("canvas");
      pageCanvas.width = canvas.width;
      pageCanvas.height = sh;
      const ctx = pageCanvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh);
        const imgData = pageCanvas.toDataURL("image/png");
        const renderedHeightMm = sh / pxPerMm;
        pdf.addImage(imgData, "PNG", 0, 0, pageWidthMm, renderedHeightMm);
      }

      pdf.setFontSize(8.5);
      pdf.setTextColor(148, 163, 184);
      pdf.text(
        `SolveDesk  ·  Page ${pageIdx + 1} of ${totalPages}`,
        pageWidthMm / 2,
        pageHeightMm - 4.5,
        { align: "center" }
      );
    }

    const outName = options.filename.endsWith(".pdf")
      ? options.filename
      : `${options.filename}.pdf`;
    pdf.save(outName);
    return outName;
  } finally {
    document.body.removeChild(host);
  }
}

export async function exportMarkdownToPdf(options: {
  title: string;
  subtitle?: string;
  markdown: string;
  filename?: string;
}): Promise<string> {
  const html = renderMarkdownToSafeHtml(options.markdown);
  return renderHtmlToPdfDownload({
    title: options.title,
    subtitle: options.subtitle,
    bodyHtml: html || `<p class="sd-pdf-muted">Empty document.</p>`,
    filename: `${slugify(options.filename || options.title)}.pdf`,
  });
}

export async function exportSubjectToPdf(
  payload: SubjectExportPayload
): Promise<string> {
  const html = renderSubjectHtmlSection(payload);
  return renderHtmlToPdfDownload({
    title: payload.subjectName,
    subtitle: payload.courseTitle
      ? `${payload.courseTitle}${
          payload.subjectCode ? ` · ${payload.subjectCode}` : ""
        }`
      : payload.subjectCode || undefined,
    bodyHtml: html,
    filename: `${slugify(payload.subjectName)}-notes.pdf`,
  });
}

export async function exportCourseToPdf(
  payload: CourseExportPayload
): Promise<string> {
  const html = payload.subjects
    .map((subj) => renderSubjectHtmlSection(subj))
    .join('<hr style="margin: 24px 0; border-top: 2px solid #e2e8f0;" />');

  return renderHtmlToPdfDownload({
    title: payload.courseTitle,
    subtitle: `${payload.category.toUpperCase()}${
      payload.description ? ` · ${payload.description}` : ""
    }`,
    bodyHtml: html || `<p class="sd-pdf-muted">No subjects added yet.</p>`,
    filename: `${slugify(payload.courseTitle)}-backup.pdf`,
  });
}

export async function exportPaperRevisionToPdf(options: {
  paperTitle: string;
  examYear?: string;
  notes: Array<{ label: string; lmrMarkdown: string }>;
  formulas: Array<{
    title: string;
    latexFormula: string;
    description?: string | null;
  }>;
}): Promise<string> {
  const parts: string[] = [];

  if (options.notes.length > 0) {
    parts.push(`<h2>High-Yield LMR Takeaways (${options.notes.length})</h2>`);
    for (const n of options.notes) {
      parts.push(`<h3>${escapeHtml(n.label)}</h3>`);
      parts.push(renderMarkdownToSafeHtml(n.lmrMarkdown));
    }
  }

  if (options.formulas.length > 0) {
    parts.push(`<h2>Pinned Exam Formulas (${options.formulas.length})</h2>`);
    for (const f of options.formulas) {
      const rendered = katex.renderToString(f.latexFormula, {
        displayMode: true,
        throwOnError: false,
      });
      parts.push(
        `<div class="sd-pdf-formula-card"><div class="sd-pdf-formula-title">${escapeHtml(
          f.title
        )}</div><div class="sd-pdf-math-block">${rendered}</div>${
          f.description?.trim()
            ? `<div class="sd-pdf-muted">${escapeHtml(
                f.description.trim()
              )}</div>`
            : ""
        }</div>`
      );
    }
  }

  return renderHtmlToPdfDownload({
    title: `${options.paperTitle} — Revision Sheet`,
    subtitle: options.examYear,
    bodyHtml: parts.join("") || `<p class="sd-pdf-muted">No revision content yet.</p>`,
    filename: `${slugify(options.paperTitle)}-revision.pdf`,
  });
}
