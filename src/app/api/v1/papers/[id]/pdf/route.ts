import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { validatePathParams } from "@/lib/api-validator";
import { paperIdParamSchema } from "@/lib/validations/paper";
import {
  getPaperByIdService,
  updatePaperPdfUrlService,
} from "@/services/papers.service";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { uploadPdfBufferToCloudinary } from "@/lib/cloudinary";
import {
  OK,
  BAD_REQUEST,
  NOT_FOUND,
  FORBIDDEN,
  INTERNAL_SERVER_ERROR,
  PAYLOAD_TOO_LARGE,
} from "@/constants/http-status";

const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

/**
 * POST /api/v1/papers/[id]/pdf
 * Securely uploads a paper PDF document to Cloudinary and links it to the paper record.
 */
export const POST = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 20); // 20 uploads per window
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, paperIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const { id: paperId } = paramResult.data;
    const authContext = await getAuthSession(request);

    // Check if paper exists and tenant permissions
    const paper = await getPaperByIdService(paperId, authContext);
    if (!paper) {
      return apiError(`Question paper with ID "${paperId}" was not found or access denied`, {
        status: NOT_FOUND,
        errors: [{ field: "paperId", message: "Question paper does not exist or access denied" }],
      });
    }

    try {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;

      if (!file) {
        return apiError("No PDF file provided in form data", {
          status: BAD_REQUEST,
          errors: [{ field: "file", message: "No PDF file provided in form data" }],
        });
      }

      // Validate file type
      const isPdf =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");

      if (!isPdf) {
        return apiError("Only official PDF documents (.pdf) are supported", {
          status: BAD_REQUEST,
          errors: [{ field: "file", message: "Only official PDF documents (.pdf) are supported" }],
        });
      }

      // Validate size limit (25MB)
      if (file.size > MAX_PDF_SIZE_BYTES) {
        return apiError(
          `PDF file exceeds maximum limit of 25MB (File size: ${(
            file.size /
            (1024 * 1024)
          ).toFixed(2)}MB)`,
          {
            status: PAYLOAD_TOO_LARGE,
            errors: [
              {
                field: "file",
                message: `PDF file exceeds maximum limit of 25MB (File size: ${(
                  file.size /
                  (1024 * 1024)
                ).toFixed(2)}MB)`,
              },
            ],
          }
        );
      }

      // Convert to Node Buffer
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // Sanitize file name for public ID
      const cleanFileName = file.name
        .replace(/\.[^/.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "_");

      // Upload to Cloudinary
      const uploadResult = await uploadPdfBufferToCloudinary(buffer, {
        folder: "solvedesk/papers",
        publicId: `${paperId}_${cleanFileName}`,
        fileName: file.name,
      });

      // Update database record with Cloudinary secure URL
      const updated = await updatePaperPdfUrlService(
        paperId,
        uploadResult.secureUrl,
        authContext
      );

      if (!updated) {
        return apiError("Unauthorized to update paper PDF URL", {
          status: FORBIDDEN,
          errors: [{ field: "paperId", message: "Unauthorized to update paper PDF URL" }],
        });
      }

      return apiResponse(
        {
          paperId,
          pdfUrl: uploadResult.secureUrl,
          publicId: uploadResult.publicId,
          fileName: file.name,
          bytes: uploadResult.bytes,
        },
        {
          status: OK,
          message: "PDF document uploaded successfully to Cloudinary and linked to paper",
        }
      );
    } catch (err: unknown) {
      console.error("[UploadPdfRoute] Error uploading to Cloudinary:", err);
      return apiError(
        err instanceof Error
          ? err.message
          : "Failed to upload PDF document to Cloudinary",
        {
          status: INTERNAL_SERVER_ERROR,
          errors: [
            {
              field: "upload",
              message:
                err instanceof Error
                  ? err.message
                  : "Failed to upload PDF document to Cloudinary",
            },
          ],
        }
      );
    }
  }
);
