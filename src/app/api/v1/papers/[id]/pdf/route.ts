import { NextRequest } from "next/server";
import { apiError, apiResponse } from "@/lib/api-response";
import { validatePathParams } from "@/lib/api-validator";
import { paperIdParamSchema } from "@/lib/validations/paper";
import { withAuth } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import {
  MAX_PDF_BYTES,
  getPaperPdfService,
  uploadPaperPdfService,
} from "@/services/files.service";
import {
  BAD_REQUEST,
  OK,
  PAYLOAD_TOO_LARGE,
  UNSUPPORTED_MEDIA_TYPE,
} from "@/constants/http-status";

export const GET = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (_request: NextRequest, { params, auth }) => {
    const paramResult = validatePathParams(await params, paperIdParamSchema);
    if (!paramResult.success) return paramResult.errorResponse;

    return getPaperPdfService(paramResult.data.id, auth);
  }, { rateLimit: { bucket: "paper-pdf:GET", limit: 60 } })
);

export const PUT = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (request: NextRequest, { params, auth }) => {
    const paramResult = validatePathParams(await params, paperIdParamSchema);
    if (!paramResult.success) return paramResult.errorResponse;

    if (!(request.headers.get("content-type") || "").startsWith("multipart/form-data")) {
      return apiError("Expected multipart/form-data with a 'file' field", {
        status: UNSUPPORTED_MEDIA_TYPE,
      });
    }
    const declaredLength = Number(request.headers.get("content-length") || 0);
    if (declaredLength > MAX_PDF_BYTES + 64 * 1024) {
      return apiError("PDF is larger than 25 MB", { status: PAYLOAD_TOO_LARGE });
    }

    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) {
      return apiError("Missing 'file' field", { status: BAD_REQUEST });
    }

    await uploadPaperPdfService(paramResult.data.id, Buffer.from(await file.arrayBuffer()), auth);
    return apiResponse({ id: paramResult.data.id, hasPdf: true }, { status: OK, message: "PDF uploaded" });
  }, { rateLimit: { bucket: "paper-pdf:PUT", limit: 10 } })
);
