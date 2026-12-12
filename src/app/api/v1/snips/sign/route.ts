import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { generateCloudinaryUploadSignature } from "@/lib/cloudinary";
import { withErrorHandling } from "@/lib/with-error-handling";
import { BAD_REQUEST, OK } from "@/constants/http-status";

/**
 * POST /api/v1/snips/sign
 * Returns a short-lived Cloudinary upload signature so the browser can upload
 * compressed WebP snips directly to Cloudinary (single hop, 0 DB queries).
 * Session cookie presence is enforced by src/proxy.ts.
 */
export const POST = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 60);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const body = await request.json().catch(() => ({}));
  const paperId = String(body?.paperId || "").trim();
  const pageNumber = Number(body?.pageNumber || 1);
  const rawUserId = String(body?.userId || "").trim();

  if (!paperId || !/^[a-zA-Z0-9_-]+$/.test(paperId)) {
    return apiError("Valid paperId is required", {
      status: BAD_REQUEST,
      errors: [{ field: "paperId", message: "Invalid or missing paperId" }],
    });
  }

  const ownerFolder = rawUserId
    ? rawUserId.replace(/[^a-zA-Z0-9_-]/g, "_")
    : "guest";
  const safePage = Number.isFinite(pageNumber) && pageNumber > 0 ? Math.floor(pageNumber) : 1;

  const signed = generateCloudinaryUploadSignature({
    folder: `solvedesk/snips/${ownerFolder}/${paperId}`,
    publicId: `page-${safePage}-${Date.now()}`,
  });

  return apiResponse(signed, {
    status: OK,
    message: "Upload signature generated",
  });
});
