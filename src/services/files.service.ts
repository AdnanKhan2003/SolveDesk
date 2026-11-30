import type { AuthContext } from "@/lib/auth-session";
import { HttpError, NotFoundError } from "@/lib/errors";
import { PAYLOAD_TOO_LARGE, UNSUPPORTED_MEDIA_TYPE } from "@/constants/http";
import {
  deletePrivateFiles,
  deletePrivateFilesByPrefix,
  fetchPrivateFile,
  uploadPrivateFile,
} from "@/lib/cloudinary";
import logger from "@/lib/logger";
import { papersRepository } from "@/repositories/papers.repository";
import { requirePaperAccess, requireQuestionAccess } from "@/services/access.service";

export const MAX_PDF_BYTES = 25 * 1024 * 1024;
export const MAX_SNIP_BYTES = 5 * 1024 * 1024;

const PDF_MAGIC = Buffer.from("%PDF-");
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export const pdfPublicId = (paperId: string) => `papers/${paperId}.pdf`;
// pdf_url was client-writable before, so only trust it as a flag, never as the file id
export const hasUploadedPdf = (paper: { id: string; pdfUrl: string | null }) =>
  paper.pdfUrl === pdfPublicId(paper.id);
export const snipPublicId = (paperId: string, questionId: string) => `snips/${paperId}/${questionId}`;
export const snipPath = (questionId: string) => `/api/v1/questions/${questionId}/snip`;

export async function uploadPaperPdfService(
  paperId: string,
  bytes: Buffer,
  auth: AuthContext
): Promise<void> {
  await requirePaperAccess(paperId, auth);
  if (bytes.length > MAX_PDF_BYTES) {
    throw new HttpError(PAYLOAD_TOO_LARGE, "PDF is larger than 25 MB");
  }
  if (!bytes.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC)) {
    throw new HttpError(UNSUPPORTED_MEDIA_TYPE, "File is not a PDF");
  }

  const publicId = pdfPublicId(paperId);
  await uploadPrivateFile(bytes, publicId, "raw");
  await papersRepository.setPdfPublicId(paperId, publicId);
}

export async function getPaperPdfService(paperId: string, auth: AuthContext): Promise<Response> {
  const { paper } = await requirePaperAccess(paperId, auth);
  if (!hasUploadedPdf(paper)) throw new NotFoundError("No PDF has been uploaded for this paper");

  const upstream = await fetchPrivateFile(pdfPublicId(paper.id), "raw");
  if (!upstream) throw new NotFoundError("No PDF has been uploaded for this paper");

  return new Response(upstream.body, {
    headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store" },
  });
}

export function decodeSnip(dataUrl: string): Buffer {
  const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  if (bytes.length > MAX_SNIP_BYTES) {
    throw new HttpError(PAYLOAD_TOO_LARGE, "Snipped image is larger than 5 MB");
  }
  if (!bytes.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) {
    throw new HttpError(UNSUPPORTED_MEDIA_TYPE, "Snipped image must be a PNG");
  }
  return bytes;
}

export async function getQuestionSnipService(questionId: string, auth: AuthContext): Promise<Response> {
  const question = await requireQuestionAccess(questionId, auth);
  const upstream = await fetchPrivateFile(snipPublicId(question.paperId, question.id), "image", "png");
  if (!upstream) throw new NotFoundError("Snipped image not found");

  return new Response(upstream.body, {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=86400" },
  });
}

export async function deletePaperFiles(paperId: string): Promise<void> {
  const results = await Promise.allSettled([
    deletePrivateFiles([pdfPublicId(paperId)], "raw"),
    deletePrivateFilesByPrefix(`snips/${paperId}/`, "image"),
  ]);
  for (const r of results) {
    if (r.status === "rejected") {
      logger.error(
        { paperId, error: r.reason instanceof Error ? r.reason.message : String(r.reason) },
        "Failed to delete paper files from Cloudinary"
      );
    }
  }
}
