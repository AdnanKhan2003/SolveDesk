import { HttpError, NotFoundError } from "@/lib/errors";
import { PAYLOAD_TOO_LARGE, UNSUPPORTED_MEDIA_TYPE } from "@/constants/http";
import { deletePrivateFiles, fetchPrivateFile } from "@/lib/cloudinary";
import logger from "@/lib/logger";

export const MAX_PDF_BYTES = 25 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const PDF_MAGIC = Buffer.from("%PDF-");
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export const resourcePdfId = (resourceId: string) => `resources/${resourceId}.pdf`;
export const assetImageId = (assetId: string) => `assets/${assetId}`;
export const assetPath = (assetId: string) => `/api/v1/assets/${assetId}`;

export function assertPdf(bytes: Buffer): void {
  if (bytes.length > MAX_PDF_BYTES) {
    throw new HttpError(PAYLOAD_TOO_LARGE, "PDF is larger than 25 MB");
  }
  if (!bytes.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC)) {
    throw new HttpError(UNSUPPORTED_MEDIA_TYPE, "File is not a PDF");
  }
}

// width and height come from the PNG header, so they can't be spoofed by the client
export function assertPng(bytes: Buffer): { width: number; height: number } {
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new HttpError(PAYLOAD_TOO_LARGE, "Image is larger than 5 MB");
  }
  if (bytes.length < 24 || !bytes.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) {
    throw new HttpError(UNSUPPORTED_MEDIA_TYPE, "Image must be a PNG");
  }
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

export async function streamPrivateFile(
  publicId: string,
  resourceType: "raw" | "image",
  format: string,
  headers: Record<string, string>,
  notFoundMessage: string
): Promise<Response> {
  const upstream = await fetchPrivateFile(publicId, resourceType, format);
  if (!upstream) throw new NotFoundError(notFoundMessage);
  return new Response(upstream.body, { headers });
}

export async function deleteFilesQuietly(
  files: { publicIds: string[]; resourceType: "raw" | "image" }[],
  context: Record<string, unknown>
): Promise<void> {
  const results = await Promise.allSettled(
    files
      .filter((f) => f.publicIds.length > 0)
      .map((f) => deletePrivateFiles(f.publicIds, f.resourceType))
  );
  for (const r of results) {
    if (r.status === "rejected") {
      logger.error(
        { ...context, error: r.reason instanceof Error ? r.reason.message : String(r.reason) },
        "Failed to delete files from Cloudinary"
      );
    }
  }
}
