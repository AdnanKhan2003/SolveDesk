import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth-session";
import { getPaperByIdService } from "@/services/papers.service";
import { uploadImageBufferToCloudinary } from "@/lib/cloudinary";
import { withErrorHandling } from "@/lib/with-error-handling";
import {
  BAD_REQUEST,
  CREATED,
  NOT_FOUND,
  PAYLOAD_TOO_LARGE,
} from "@/constants/http-status";

const MAX_SNIP_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = new Set(["image/webp", "image/png", "image/jpeg"]);

/**
 * POST /api/v1/snips
 * Uploads a compressed Blob snip from the PDF viewer into an organized
 * Cloudinary folder: `solvedesk/snips/{userId}/{paperId}/page-{pageNumber}-{ts}`
 */
export const POST = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 60);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const paperId = String(formData.get("paperId") || "").trim();
  const pageNumber = Number(formData.get("pageNumber") || 1);

  if (!file) {
    return apiError("Snip image file is required", {
      status: BAD_REQUEST,
      errors: [{ field: "file", message: "No image blob provided" }],
    });
  }

  if (!paperId || !/^[a-zA-Z0-9_-]+$/.test(paperId)) {
    return apiError("Valid paperId is required", {
      status: BAD_REQUEST,
      errors: [{ field: "paperId", message: "Invalid or missing paperId" }],
    });
  }

  if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type)) {
    return apiError("Only WebP, PNG, or JPEG snip images are allowed", {
      status: BAD_REQUEST,
      errors: [{ field: "file", message: "Unsupported image format" }],
    });
  }

  if (file.size > MAX_SNIP_SIZE_BYTES) {
    return apiError("Snip image exceeds 5MB limit", {
      status: PAYLOAD_TOO_LARGE,
      errors: [{ field: "file", message: "Maximum snip size is 5MB" }],
    });
  }

  const authContext = await getAuthSession(request);
  const paper = await getPaperByIdService(paperId, authContext);
  if (!paper) {
    return apiError(`Paper "${paperId}" not found or access denied`, {
      status: NOT_FOUND,
      errors: [{ field: "paperId", message: "Paper not found or access denied" }],
    });
  }

  const ownerFolder = (authContext?.userId || "guest").replace(/[^a-zA-Z0-9_-]/g, "_");
  const safePage = Number.isFinite(pageNumber) && pageNumber > 0 ? Math.floor(pageNumber) : 1;
  const folder = `solvedesk/snips/${ownerFolder}/${paperId}`;
  const publicId = `page-${safePage}-${Date.now()}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const uploaded = await uploadImageBufferToCloudinary(buffer, {
    folder,
    publicId,
    format: "webp",
  });

  return apiResponse(
    {
      url: uploaded.secureUrl,
      publicId: uploaded.publicId,
      folder,
      bytes: uploaded.bytes,
    },
    {
      status: CREATED,
      message: "Snip uploaded to Cloudinary",
    }
  );
});
