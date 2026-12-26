import { BlendMode, LineCapStyle, PDFDocument, StandardFonts, degrees, rgb, type PDFFont } from "pdf-lib";
import { BASE_PAGE_WIDTH, type NormalizedPoint, type PdfAnnotationDocument } from "./pdf-editor-types";

function hexToRgb(color: string) {
  const rgbaMatch = color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgbaMatch) return rgb(+rgbaMatch[1] / 255, +rgbaMatch[2] / 255, +rgbaMatch[3] / 255);
  let hex = color.replace("#", "");
  if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join("");
  const num = parseInt(hex.slice(0, 6), 16);
  if (Number.isNaN(num)) return rgb(0, 0, 0);
  return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255);
}

// annotation coords are normalized to the page as displayed (pdf.js applies the page's own /Rotate),
// pdf-lib draws in the unrotated MediaBox, so undo that rotation here
function toMediaBox(nx: number, ny: number, width: number, height: number, angle: number) {
  let rx = nx;
  let ry = ny;
  if (angle === 90) [rx, ry] = [ny, 1 - nx];
  else if (angle === 180) [rx, ry] = [1 - nx, 1 - ny];
  else if (angle === 270) [rx, ry] = [1 - ny, nx];
  return { x: rx * width, y: (1 - ry) * height };
}

// Helvetica only covers WinAnsi, so swap characters it cannot encode instead of failing the whole export
function encodable(font: PDFFont, line: string) {
  return [...line]
    .map((ch) => {
      try {
        font.encodeText(ch);
        return ch;
      } catch {
        return "?";
      }
    })
    .join("");
}

export async function exportAnnotatedPdfBytes(source: ArrayBuffer, annotations: PdfAnnotationDocument): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(source, { ignoreEncryption: true });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages();

  for (let i = 0; i < pages.length; i++) {
    const items = annotations.items.filter((item) => item.pageNumber === i + 1);
    if (items.length === 0) continue;
    const page = pages[i];
    const { width, height } = page.getSize();
    const angle = (((page.getRotation().angle || 0) % 360) + 360) % 360;
    const displayWidth = angle === 90 || angle === 270 ? height : width;
    const unit = displayWidth / BASE_PAGE_WIDTH;
    const map = (p: NormalizedPoint) => toMediaBox(p.x, p.y, width, height, angle);

    // one path per stroke so translucent highlights don't darken where segments overlap
    const strokePath = (points: NormalizedPoint[]) =>
      points
        .map(map)
        .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${(-p.y).toFixed(2)}`)
        .join(" ") + (points.length === 1 ? " l 0.01 0" : "");

    for (const item of items) {
      const color = hexToRgb(item.color);
      if (item.type === "highlight") {
        if (item.mode === "text" && item.rects) {
          for (const r of item.rects) {
            const a = map({ x: r.x, y: r.y });
            const b = map({ x: r.x + r.width, y: r.y + r.height });
            page.drawRectangle({
              x: Math.min(a.x, b.x),
              y: Math.min(a.y, b.y),
              width: Math.abs(b.x - a.x),
              height: Math.abs(b.y - a.y),
              color,
              opacity: 0.4,
              blendMode: BlendMode.Multiply,
            });
          }
        } else if (item.points?.length) {
          page.drawSvgPath(strokePath(item.points), {
            x: 0,
            y: 0,
            borderColor: color,
            borderWidth: Math.max(2, item.thickness * unit),
            borderOpacity: 0.4,
            borderLineCap: LineCapStyle.Round,
            blendMode: BlendMode.Multiply,
          });
        }
      } else if (item.type === "pen" && item.points.length) {
        page.drawSvgPath(strokePath(item.points), {
          x: 0,
          y: 0,
          borderColor: color,
          borderWidth: Math.max(0.75, item.thickness * unit),
          borderLineCap: LineCapStyle.Round,
        });
      } else if (item.type === "text" && item.text.trim()) {
        const size = Math.max(6, item.fontSize * unit);
        const origin = map({ x: item.x, y: item.y });
        // text runs along the displayed page, i.e. rotated with the page's own /Rotate
        const rad = (angle * Math.PI) / 180;
        item.text.split("\n").forEach((line, idx) => {
          const down = size + idx * size * 1.25;
          page.drawText(encodable(font, line), {
            x: origin.x + down * Math.sin(rad),
            y: origin.y - down * Math.cos(rad),
            size,
            font,
            color,
            rotate: angle ? degrees(angle) : undefined,
          });
        });
      }
    }
  }

  return pdf.save();
}

export function downloadPdfBytes(bytes: Uint8Array, filename: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.toLowerCase().endsWith(".pdf") ? filename : `${filename}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
