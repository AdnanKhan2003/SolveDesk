"use client";

import { PDFDocument, rgb, StandardFonts, degrees, LineCapStyle } from "pdf-lib";
import type { PdfAnnotationDocument } from "./pdf-editor-types";

function hexToRgbTuple(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { r: 0, g: 0, b: 0 };
  }
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

/**
 * Maps a normalized (0..1) coordinate from the 0°-user-rotation display space
 * into pdf-lib's MediaBox space, accounting for any inherent PDF page rotation.
 */
function toPdfMediaBoxPoint(
  nx: number,
  ny: number,
  mediaWidth: number,
  mediaHeight: number,
  inherentAngle: number
): { x: number; y: number } {
  const normAngle = ((inherentAngle % 360) + 360) % 360;
  // Convert top-left normalized (nx, ny) back into unrotated MediaBox
  let rx = nx;
  let ry = ny;
  if (normAngle === 90) {
    rx = ny;
    ry = 1 - nx;
  } else if (normAngle === 180) {
    rx = 1 - nx;
    ry = 1 - ny;
  } else if (normAngle === 270) {
    rx = 1 - ny;
    ry = nx;
  }
  return {
    x: rx * mediaWidth,
    y: (1 - ry) * mediaHeight,
  };
}

/**
 * Flattens all vector pen strokes, highlights, text annotations, and page rotations
 * directly into a valid PDF binary using `pdf-lib`.
 */
export async function exportAnnotatedPdfBytes(
  sourceBuffer: ArrayBuffer,
  annotations: PdfAnnotationDocument
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(sourceBuffer, {
    ignoreEncryption: true,
  });
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();

  for (let i = 0; i < pages.length; i++) {
    const pageNumber = i + 1;
    const page = pages[i];
    const { width, height } = page.getSize();
    const inherentAngle = page.getRotation().angle || 0;
    const extraRotation = annotations.pageRotations[String(pageNumber)] || 0;
    const pageItems = annotations.items.filter(
      (item) => item.pageNumber === pageNumber
    );

    const scaleBase = Math.max(width, 612) / 612;

    for (const item of pageItems) {
      if (item.type === "highlight") {
        const c = hexToRgbTuple(item.color);
        const color = rgb(c.r, c.g, c.b);

        if (item.mode === "text" && item.rects && item.rects.length > 0) {
          for (const rect of item.rects) {
            const p1 = toPdfMediaBoxPoint(
              rect.x,
              rect.y,
              width,
              height,
              inherentAngle
            );
            const p2 = toPdfMediaBoxPoint(
              rect.x + rect.width,
              rect.y + rect.height,
              width,
              height,
              inherentAngle
            );
            const minX = Math.min(p1.x, p2.x);
            const minY = Math.min(p1.y, p2.y);
            const rectW = Math.abs(p2.x - p1.x);
            const rectH = Math.abs(p2.y - p1.y);
            if (rectW > 0 && rectH > 0) {
              page.drawRectangle({
                x: minX,
                y: minY,
                width: rectW,
                height: rectH,
                color,
                opacity: 0.36,
              });
            }
          }
        } else if (item.points && item.points.length > 0) {
          const pts = item.points.map((pt) =>
            toPdfMediaBoxPoint(pt.x, pt.y, width, height, inherentAngle)
          );
          const strokeWidth = Math.max(2, item.thickness * scaleBase);
          if (pts.length === 1) {
            page.drawCircle({
              x: pts[0].x,
              y: pts[0].y,
              size: strokeWidth / 2,
              color,
              opacity: 0.36,
            });
          } else {
            for (let j = 1; j < pts.length; j++) {
              page.drawLine({
                start: pts[j - 1],
                end: pts[j],
                thickness: strokeWidth,
                color,
                opacity: 0.36,
                lineCap: LineCapStyle.Round,
              });
            }
          }
        }
      } else if (item.type === "pen" && item.points.length > 0) {
        const c = hexToRgbTuple(item.color);
        const color = rgb(c.r, c.g, c.b);
        const pts = item.points.map((pt) =>
          toPdfMediaBoxPoint(pt.x, pt.y, width, height, inherentAngle)
        );
        const strokeWidth = Math.max(0.75, item.thickness * scaleBase);
        if (pts.length === 1) {
          page.drawCircle({
            x: pts[0].x,
            y: pts[0].y,
            size: strokeWidth / 2,
            color,
          });
        } else {
          for (let j = 1; j < pts.length; j++) {
            page.drawLine({
              start: pts[j - 1],
              end: pts[j],
              thickness: strokeWidth,
              color,
              lineCap: LineCapStyle.Round,
            });
          }
        }
      } else if (item.type === "text" && item.text.trim()) {
        const c = hexToRgbTuple(item.color);
        const color = rgb(c.r, c.g, c.b);
        const fontSize = Math.max(8, item.fontSize * scaleBase);
        const origin = toPdfMediaBoxPoint(
          item.x,
          item.y,
          width,
          height,
          inherentAngle
        );
        const lines = item.text.split("\n");
        const lineHeight = fontSize * 1.25;
        const normAngle = ((inherentAngle % 360) + 360) % 360;
        const textRotate =
          normAngle === 90
            ? degrees(90)
            : normAngle === 180
            ? degrees(180)
            : normAngle === 270
            ? degrees(270)
            : undefined;

        lines.forEach((line, idx) => {
          page.drawText(line, {
            x: origin.x,
            y: origin.y - fontSize - idx * lineHeight,
            size: fontSize,
            font: helvetica,
            color,
            rotate: textRotate,
          });
        });
      }
    }

    if (extraRotation !== 0) {
      page.setRotation(degrees((inherentAngle + extraRotation) % 360));
    }
  }

  return pdfDoc.save();
}

export function triggerPdfBlobDownload(bytes: Uint8Array, filename: string) {
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  const blob = new Blob([safeBytes.buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
