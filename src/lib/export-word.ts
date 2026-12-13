"use client";

import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type IParagraphOptions,
  type ParagraphChild,
} from "docx";
import { Marked, type Token, type Tokens } from "marked";
import type {
  CourseExportPayload,
  SubjectExportPayload,
} from "./export-backup";

// ============================================================================
// Helpers: Download & Slug
// ============================================================================

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "solvedesk-export"
  );
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ============================================================================
// LaTeX -> Readable Unicode Math (for clean editable text in Word)
// ============================================================================

const LATEX_SYMBOL_MAP: Record<string, string> = {
  "\\alpha": "α",
  "\\beta": "β",
  "\\gamma": "γ",
  "\\delta": "δ",
  "\\epsilon": "ε",
  "\\varepsilon": "ε",
  "\\zeta": "ζ",
  "\\eta": "η",
  "\\theta": "θ",
  "\\iota": "ι",
  "\\kappa": "κ",
  "\\lambda": "λ",
  "\\mu": "μ",
  "\\nu": "ν",
  "\\xi": "ξ",
  "\\pi": "π",
  "\\rho": "ρ",
  "\\sigma": "σ",
  "\\tau": "τ",
  "\\upsilon": "υ",
  "\\phi": "φ",
  "\\varphi": "φ",
  "\\chi": "χ",
  "\\psi": "ψ",
  "\\omega": "ω",
  "\\Gamma": "Γ",
  "\\Delta": "Δ",
  "\\Theta": "Θ",
  "\\Lambda": "Λ",
  "\\Sigma": "Σ",
  "\\Phi": "Φ",
  "\\Psi": "Ψ",
  "\\Omega": "Ω",
  "\\sum": "∑",
  "\\prod": "∏",
  "\\int": "∫",
  "\\infty": "∞",
  "\\partial": "∂",
  "\\nabla": "∇",
  "\\forall": "∀",
  "\\exists": "∃",
  "\\in": "∈",
  "\\notin": "∉",
  "\\subset": "⊂",
  "\\subseteq": "⊆",
  "\\cup": "∪",
  "\\cap": "∩",
  "\\emptyset": "∅",
  "\\to": "→",
  "\\rightarrow": "→",
  "\\leftarrow": "←",
  "\\implies": "⇒",
  "\\iff": "⇔",
  "\\le": "≤",
  "\\leq": "≤",
  "\\ge": "≥",
  "\\geq": "≥",
  "\\neq": "≠",
  "\\approx": "≈",
  "\\equiv": "≡",
  "\\cdot": "·",
  "\\times": "×",
  "\\div": "÷",
  "\\pm": "±",
  "\\mp": "∓",
  "\\sqrt": "√",
  "\\quad": "  ",
  "\\qquad": "    ",
  "\\,": " ",
  "\\;": " ",
  "\\:": " ",
};

const SUPERSCRIPTS: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻",
  "=": "⁼",
  "(": "⁽",
  ")": "⁾",
  "n": "ⁿ",
  "i": "ⁱ",
};

const SUBSCRIPTS: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
  "+": "₊",
  "-": "₋",
  "=": "₌",
  "(": "₍",
  ")": "₎",
  "i": "ᵢ",
  "j": "ⱼ",
  "k": "ₖ",
  "n": "ₙ",
  "t": "ₜ",
  "0 ": "₀",
};

function latexToReadableMath(latex: string): string {
  let out = latex.trim();

  // Handle \frac{a}{b} -> (a)/(b)
  for (let i = 0; i < 4; i++) {
    out = out.replace(
      /\\frac\{([^{}]+)\}\{([^{}]+)\}/g,
      (_, num, den) => `(${num}) / (${den})`
    );
  }
  // Handle \text{...} / \operatorname{...}
  out = out.replace(/\\(?:text|operatorname|mathrm|mathbf)\{([^{}]+)\}/g, "$1");
  // Handle \left / \right
  out = out.replace(/\\(?:left|right)\s*/g, "");
  // Handle \{ and \}
  out = out.replace(/\\\{/g, "{").replace(/\\\}/g, "}");

  // Replace known symbols longest-key first
  const keys = Object.keys(LATEX_SYMBOL_MAP).sort(
    (a, b) => b.length - a.length
  );
  for (const key of keys) {
    out = out.split(key).join(LATEX_SYMBOL_MAP[key]);
  }

  // Convert simple single-char or short superscripts ^{...} / ^x
  out = out.replace(/\^\{([^{}]+)\}|\^([0-9ni])/g, (full, braced, single) => {
    const raw = braced ?? single ?? "";
    const mapped = raw
      .split("")
      .map((ch: string) => SUPERSCRIPTS[ch] ?? "")
      .join("");
    return mapped.length === raw.length ? mapped : `^(${raw})`;
  });

  // Convert simple subscripts _{...} / _x
  out = out.replace(/_\{([^{}]+)\}|_([0-9ijknt])/g, (full, braced, single) => {
    const raw = braced ?? single ?? "";
    const mapped = raw
      .split("")
      .map((ch: string) => SUBSCRIPTS[ch] ?? "")
      .join("");
    return mapped.length === raw.length ? mapped : `_${raw}`;
  });

  // Clean remaining redundant braces
  out = out.replace(/\{([^{}]+)\}/g, "$1");
  return out.replace(/\s+/g, " ").trim();
}

// ============================================================================
// Image Fetch & PNG Conversion (for WebP PDF snips -> Word ImageRun)
// ============================================================================

async function fetchImageAsPng(
  url: string
): Promise<{ data: Uint8Array; width: number; height: number } | null> {
  try {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    const loaded = await new Promise<HTMLImageElement>((resolve, reject) => {
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = url;
    });

    const natW = loaded.naturalWidth || 480;
    const natH = loaded.naturalHeight || 240;
    const canvas = document.createElement("canvas");
    canvas.width = natW;
    canvas.height = natH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(loaded, 0, 0, natW, natH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (!blob) return null;
    const buffer = await blob.arrayBuffer();

    const maxDocWidth = 540;
    const scale = natW > maxDocWidth ? maxDocWidth / natW : 1;
    return {
      data: new Uint8Array(buffer),
      width: Math.round(natW * scale),
      height: Math.round(natH * scale),
    };
  } catch {
    return null;
  }
}

// ============================================================================
// Marked Instance with Custom BlockMath & InlineMath Extensions
// ============================================================================

interface MathToken extends Tokens.Generic {
  type: "blockMath" | "inlineMath";
  raw: string;
  text: string;
}

function createMarkdownLexer(): Marked {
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
          } satisfies MathToken;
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
          } satisfies MathToken;
        },
      },
    ],
  });
  return m;
}

const wordMarkdown = createMarkdownLexer();

// ============================================================================
// Token -> docx Paragraphs & Tables Converter
// ============================================================================

interface InlineStyle {
  bold?: boolean;
  italics?: boolean;
  strike?: boolean;
  code?: boolean;
}

async function inlineTokensToChildren(
  tokens: Token[] | undefined,
  style: InlineStyle = {}
): Promise<ParagraphChild[]> {
  if (!tokens || tokens.length === 0) return [];
  const children: ParagraphChild[] = [];

  for (const token of tokens) {
    switch (token.type) {
      case "text": {
        const t = token as Tokens.Text;
        if (t.tokens && t.tokens.length > 0) {
          children.push(...(await inlineTokensToChildren(t.tokens, style)));
        } else {
          children.push(
            new TextRun({
              text: t.text,
              bold: style.bold,
              italics: style.italics,
              strike: style.strike,
              font: style.code ? "Consolas" : undefined,
              color: style.code ? "1D4ED8" : undefined,
            })
          );
        }
        break;
      }
      case "strong": {
        const s = token as Tokens.Strong;
        children.push(
          ...(await inlineTokensToChildren(s.tokens, { ...style, bold: true }))
        );
        break;
      }
      case "em": {
        const e = token as Tokens.Em;
        children.push(
          ...(await inlineTokensToChildren(e.tokens, {
            ...style,
            italics: true,
          }))
        );
        break;
      }
      case "del": {
        const d = token as Tokens.Del;
        children.push(
          ...(await inlineTokensToChildren(d.tokens, { ...style, strike: true }))
        );
        break;
      }
      case "codespan": {
        const c = token as Tokens.Codespan;
        children.push(
          new TextRun({
            text: c.text,
            font: "Consolas",
            size: 20,
            color: "1E40AF",
            shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
          })
        );
        break;
      }
      case "inlineMath": {
        const mathTok = token as MathToken;
        children.push(
          new TextRun({
            text: latexToReadableMath(mathTok.text),
            font: "Cambria Math",
            italics: true,
            color: "4338CA",
          })
        );
        break;
      }
      case "link": {
        const l = token as Tokens.Link;
        const linkChildren = await inlineTokensToChildren(l.tokens, style);
        children.push(
          new ExternalHyperlink({
            link: l.href,
            children:
              linkChildren.length > 0
                ? linkChildren
                : [
                    new TextRun({
                      text: l.text || l.href,
                      style: "Hyperlink",
                    }),
                  ],
          })
        );
        break;
      }
      case "image": {
        const imgTok = token as Tokens.Image;
        const fetched = await fetchImageAsPng(imgTok.href);
        if (fetched) {
          children.push(
            new ImageRun({
              type: "png",
              data: fetched.data,
              transformation: {
                width: fetched.width,
                height: fetched.height,
              },
            })
          );
        } else {
          children.push(
            new TextRun({
              text: `[Image: ${imgTok.text || imgTok.href}]`,
              italics: true,
              color: "64748B",
            })
          );
        }
        break;
      }
      case "br": {
        children.push(new TextRun({ break: 1 }));
        break;
      }
      default: {
        if ("text" in token && typeof token.text === "string") {
          children.push(
            new TextRun({
              text: token.text,
              bold: style.bold,
              italics: style.italics,
            })
          );
        }
        break;
      }
    }
  }

  return children;
}

function makeBlockMathBox(latex: string): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: "F8FAFC" },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
              left: { style: BorderStyle.SINGLE, size: 12, color: "6366F1" },
              right: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
            },
            margins: { top: 120, bottom: 120, left: 180, right: 180 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: latexToReadableMath(latex),
                    font: "Cambria Math",
                    size: 24,
                    color: "1E1B4B",
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

async function tokensToDocxBlocks(
  tokens: Token[],
  listDepth = 0
): Promise<Array<Paragraph | Table>> {
  const blocks: Array<Paragraph | Table> = [];

  for (const token of tokens) {
    switch (token.type) {
      case "space":
        break;

      case "heading": {
        const h = token as Tokens.Heading;
        const levelMap: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
          1: HeadingLevel.HEADING_1,
          2: HeadingLevel.HEADING_2,
          3: HeadingLevel.HEADING_3,
          4: HeadingLevel.HEADING_4,
        };
        const children = await inlineTokensToChildren(h.tokens);
        blocks.push(
          new Paragraph({
            heading: levelMap[h.depth] ?? HeadingLevel.HEADING_3,
            spacing: { before: 220, after: 100 },
            children,
          })
        );
        break;
      }

      case "paragraph": {
        const p = token as Tokens.Paragraph;
        const children = await inlineTokensToChildren(p.tokens);
        if (children.length > 0) {
          blocks.push(
            new Paragraph({
              spacing: { after: 120 },
              children,
            })
          );
        }
        break;
      }

      case "blockMath": {
        const m = token as MathToken;
        blocks.push(makeBlockMathBox(m.text));
        blocks.push(new Paragraph({ spacing: { after: 100 }, children: [] }));
        break;
      }

      case "blockquote": {
        const bq = token as Tokens.Blockquote;
        const inner = await tokensToDocxBlocks(bq.tokens, listDepth);
        for (const item of inner) {
          if (item instanceof Paragraph) {
            blocks.push(item);
          } else {
            blocks.push(item);
          }
        }
        break;
      }

      case "code": {
        const code = token as Tokens.Code;
        const lines = code.text.split("\n");
        blocks.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                      bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                      left: { style: BorderStyle.SINGLE, size: 12, color: "475569" },
                      right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
                    },
                    margins: { top: 100, bottom: 100, left: 160, right: 160 },
                    children: lines.map(
                      (line) =>
                        new Paragraph({
                          spacing: { after: 40 },
                          children: [
                            new TextRun({
                              text: line || " ",
                              font: "Consolas",
                              size: 19,
                              color: "0F172A",
                            }),
                          ],
                        })
                    ),
                  }),
                ],
              }),
            ],
          })
        );
        blocks.push(new Paragraph({ spacing: { after: 100 }, children: [] }));
        break;
      }

      case "list": {
        const list = token as Tokens.List;
        for (let i = 0; i < list.items.length; i++) {
          const item = list.items[i];
          const bulletPrefix = item.task
            ? item.checked
              ? "☑ "
              : "☐ "
            : list.ordered
            ? `${Number(list.start || 1) + i}. `
            : "• ";

          const itemParagraphs: Paragraph[] = [];
          for (const childTok of item.tokens) {
            if (childTok.type === "text" || childTok.type === "paragraph") {
              const inlineSrc =
                "tokens" in childTok && Array.isArray(childTok.tokens)
                  ? childTok.tokens
                  : [childTok];
              const inlineRuns = await inlineTokensToChildren(inlineSrc);
              itemParagraphs.push(
                new Paragraph({
                  indent: { left: (listDepth + 1) * 360, hanging: 220 },
                  spacing: { after: 80 },
                  children: [
                    new TextRun({
                      text: itemParagraphs.length === 0 ? bulletPrefix : "",
                      bold: item.task || list.ordered,
                      color: item.checked ? "059669" : "334155",
                    }),
                    ...inlineRuns,
                  ],
                })
              );
            } else if (childTok.type === "list") {
              const nested = await tokensToDocxBlocks(
                [childTok],
                listDepth + 1
              );
              for (const n of nested) {
                if (n instanceof Paragraph) itemParagraphs.push(n);
              }
            }
          }

          if (itemParagraphs.length === 0) {
            itemParagraphs.push(
              new Paragraph({
                indent: { left: (listDepth + 1) * 360, hanging: 220 },
                spacing: { after: 80 },
                children: [new TextRun({ text: `${bulletPrefix}${item.text}` })],
              })
            );
          }

          blocks.push(...itemParagraphs);
        }
        break;
      }

      case "table": {
        const tbl = token as Tokens.Table;
        const headerCells = await Promise.all(
          tbl.header.map(async (cell) => {
            const runs = await inlineTokensToChildren(cell.tokens, {
              bold: true,
            });
            return new TableCell({
              shading: { type: ShadingType.CLEAR, fill: "E2E8F0" },
              margins: { top: 80, bottom: 80, left: 110, right: 110 },
              children: [new Paragraph({ children: runs })],
            });
          })
        );

        const bodyRows = await Promise.all(
          tbl.rows.map(async (row) => {
            const cells = await Promise.all(
              row.map(async (cell) => {
                const runs = await inlineTokensToChildren(cell.tokens);
                return new TableCell({
                  margins: { top: 70, bottom: 70, left: 110, right: 110 },
                  children: [new Paragraph({ children: runs })],
                });
              })
            );
            return new TableRow({ children: cells });
          })
        );

        blocks.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ tableHeader: true, children: headerCells }),
              ...bodyRows,
            ],
          })
        );
        blocks.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
        break;
      }

      case "hr": {
        blocks.push(
          new Paragraph({
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1" },
            },
            spacing: { before: 120, after: 160 },
            children: [],
          })
        );
        break;
      }

      default: {
        if ("text" in token && typeof token.text === "string" && token.text.trim()) {
          blocks.push(
            new Paragraph({
              spacing: { after: 100 },
              children: [new TextRun({ text: token.text })],
            })
          );
        }
        break;
      }
    }
  }

  return blocks;
}

async function markdownToDocxBlocks(
  markdown: string
): Promise<Array<Paragraph | Table>> {
  if (!markdown.trim()) return [];
  const tokens = wordMarkdown.lexer(markdown);
  return tokensToDocxBlocks(tokens);
}

function buildDocxDocument(
  docTitle: string,
  subtitle: string | undefined,
  bodyChildren: Array<Paragraph | Table>
): Document {
  const headerChildren: Paragraph[] = [
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: docTitle,
          bold: true,
          size: 40,
          color: "0F172A",
        }),
      ],
    }),
  ];

  if (subtitle) {
    headerChildren.push(
      new Paragraph({
        spacing: { after: 200 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 6, color: "E2E8F0" },
        },
        children: [
          new TextRun({
            text: subtitle,
            size: 20,
            color: "64748B",
          }),
        ],
      })
    );
  }

  const pDefaults: IParagraphOptions["spacing"] = { line: 276 };
  void pDefaults;

  return new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Calibri",
            size: 22,
            color: "1E293B",
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `SolveDesk · ${docTitle}`,
                    size: 16,
                    color: "94A3B8",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: "Exported from SolveDesk  ·  Page ",
                    size: 16,
                    color: "94A3B8",
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: "94A3B8",
                  }),
                  new TextRun({
                    text: " of ",
                    size: 16,
                    color: "94A3B8",
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 16,
                    color: "94A3B8",
                  }),
                ],
              }),
            ],
          }),
        },
        children: [...headerChildren, ...bodyChildren],
      },
    ],
  });
}

// ============================================================================
// Public Export Functions
// ============================================================================

export async function exportMarkdownToDocx(options: {
  title: string;
  subtitle?: string;
  markdown: string;
  filename?: string;
}): Promise<string> {
  const blocks = await markdownToDocxBlocks(options.markdown);
  const doc = buildDocxDocument(options.title, options.subtitle, blocks);
  const blob = await Packer.toBlob(doc);
  const file = `${slugify(options.filename || options.title)}.docx`;
  downloadBlob(file, blob);
  return file;
}

async function buildSubjectDocxChildren(
  subject: SubjectExportPayload
): Promise<Array<Paragraph | Table>> {
  const out: Array<Paragraph | Table> = [];
  const codePart = subject.subjectCode ? ` (${subject.subjectCode})` : "";

  out.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 240, after: 120 },
      children: [new TextRun({ text: `${subject.subjectName}${codePart}` })],
    })
  );

  if (subject.notesMarkdown.trim()) {
    out.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 180, after: 80 },
        children: [new TextRun({ text: "General Notes" })],
      })
    );
    out.push(...(await markdownToDocxBlocks(subject.notesMarkdown)));
  }

  if (subject.topicNotes.length > 0) {
    out.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
        children: [new TextRun({ text: "Units & Topic Notes" })],
      })
    );
    for (const topic of subject.topicNotes) {
      out.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 160, after: 60 },
          children: [
            new TextRun({
              text: `${topic.unitName || "General"} — ${topic.title}`,
            }),
          ],
        })
      );
      if (topic.contentMarkdown.trim()) {
        out.push(...(await markdownToDocxBlocks(topic.contentMarkdown)));
      }
    }
  }

  if (subject.lmrMarkdown.trim()) {
    out.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 80 },
        children: [new TextRun({ text: "Last Minute Revision (LMR)" })],
      })
    );
    out.push(...(await markdownToDocxBlocks(subject.lmrMarkdown)));
  }

  if (subject.formulas.length > 0) {
    out.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
        children: [
          new TextRun({ text: `Formulas (${subject.formulas.length})` }),
        ],
      })
    );
    for (const f of subject.formulas) {
      out.push(
        new Paragraph({
          spacing: { before: 100, after: 40 },
          children: [new TextRun({ text: f.title, bold: true })],
        })
      );
      out.push(makeBlockMathBox(f.latexFormula));
      if (f.description?.trim()) {
        out.push(
          new Paragraph({
            spacing: { before: 40, after: 100 },
            children: [
              new TextRun({
                text: f.description.trim(),
                italics: true,
                color: "64748B",
                size: 20,
              }),
            ],
          })
        );
      }
    }
  }

  if (subject.papers && subject.papers.length > 0) {
    out.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 80 },
        children: [
          new TextRun({
            text: `Linked Question Papers (${subject.papers.length})`,
          }),
        ],
      })
    );
    for (const p of subject.papers) {
      out.push(
        new Paragraph({
          indent: { left: 320, hanging: 180 },
          spacing: { after: 60 },
          children: [
            new TextRun({ text: "• " }),
            new TextRun({ text: p.title, bold: true }),
            new TextRun({
              text:
                p.totalQuestions > 0
                  ? ` (${p.examYear}) — ${p.solvedCount ?? 0}/${
                      p.totalQuestions
                    } solved`
                  : ` (${p.examYear}) — ${p.solvedCount ?? 0} solved`,
            }),
          ],
        })
      );
    }
  }

  return out;
}

export async function exportSubjectToDocx(
  payload: SubjectExportPayload
): Promise<string> {
  const children = await buildSubjectDocxChildren(payload);
  const doc = buildDocxDocument(
    payload.subjectName,
    payload.courseTitle
      ? `${payload.courseTitle}${
          payload.subjectCode ? ` · ${payload.subjectCode}` : ""
        }`
      : payload.subjectCode || undefined,
    children
  );
  const blob = await Packer.toBlob(doc);
  const filename = `${slugify(payload.subjectName)}-notes.docx`;
  downloadBlob(filename, blob);
  return filename;
}

export async function exportCourseToDocx(
  payload: CourseExportPayload
): Promise<string> {
  const allChildren: Array<Paragraph | Table> = [];
  for (let i = 0; i < payload.subjects.length; i++) {
    if (i > 0) {
      allChildren.push(new Paragraph({ children: [new PageBreak()] }));
    }
    allChildren.push(...(await buildSubjectDocxChildren(payload.subjects[i])));
  }

  const doc = buildDocxDocument(
    payload.courseTitle,
    `${payload.category.toUpperCase()}${
      payload.description ? ` · ${payload.description}` : ""
    }`,
    allChildren
  );
  const blob = await Packer.toBlob(doc);
  const filename = `${slugify(payload.courseTitle)}-backup.docx`;
  downloadBlob(filename, blob);
  return filename;
}

export async function exportPaperRevisionToDocx(options: {
  paperTitle: string;
  examYear?: string;
  notes: Array<{ label: string; lmrMarkdown: string }>;
  formulas: Array<{
    title: string;
    latexFormula: string;
    description?: string | null;
  }>;
}): Promise<string> {
  const children: Array<Paragraph | Table> = [];

  if (options.notes.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 160, after: 100 },
        children: [
          new TextRun({
            text: `High-Yield LMR Takeaways (${options.notes.length})`,
          }),
        ],
      })
    );
    for (const n of options.notes) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 140, after: 60 },
          children: [new TextRun({ text: n.label })],
        })
      );
      children.push(...(await markdownToDocxBlocks(n.lmrMarkdown)));
    }
  }

  if (options.formulas.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
        children: [
          new TextRun({
            text: `Pinned Exam Formulas (${options.formulas.length})`,
          }),
        ],
      })
    );
    for (const f of options.formulas) {
      children.push(
        new Paragraph({
          spacing: { before: 100, after: 40 },
          children: [new TextRun({ text: f.title, bold: true })],
        })
      );
      children.push(makeBlockMathBox(f.latexFormula));
      if (f.description?.trim()) {
        children.push(
          new Paragraph({
            spacing: { before: 40, after: 100 },
            children: [
              new TextRun({
                text: f.description.trim(),
                italics: true,
                color: "64748B",
                size: 20,
              }),
            ],
          })
        );
      }
    }
  }

  const doc = buildDocxDocument(
    `${options.paperTitle} — Revision Sheet`,
    options.examYear,
    children
  );
  const blob = await Packer.toBlob(doc);
  const filename = `${slugify(options.paperTitle)}-revision.docx`;
  downloadBlob(filename, blob);
  return filename;
}
