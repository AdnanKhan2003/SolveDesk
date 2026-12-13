import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiError, apiResponse } from "@/lib/api-response";
import { validateJsonBody, validatePathParams } from "@/lib/api-validator";
import {
  paperIdParamSchema,
  pdfAnnotationsSchema,
} from "@/lib/validations/paper";
import {
  getPaperAnnotationsService,
  updatePaperAnnotationsService,
} from "@/services/papers.service";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { NOT_FOUND, OK, UNAUTHORIZED } from "@/constants/http-status";

export const GET = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 120);
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, paperIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    if (!authContext) {
      return apiError("Unauthorized", { status: UNAUTHORIZED });
    }

    const annotations = await getPaperAnnotationsService(
      paramResult.data.id,
      authContext
    );
    if (!annotations) {
      return apiError("Question paper not found or access denied", {
        status: NOT_FOUND,
      });
    }

    return apiResponse(annotations, {
      status: OK,
      message: "PDF annotations retrieved",
    });
  }
);

export const PUT = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 60);
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, paperIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    if (!authContext) {
      return apiError("Unauthorized", { status: UNAUTHORIZED });
    }

    const bodyResult = await validateJsonBody(
      request,
      pdfAnnotationsSchema,
      5 * 1024 * 1024
    );
    if (!bodyResult.success) {
      return bodyResult.errorResponse;
    }

    const updated = await updatePaperAnnotationsService(
      paramResult.data.id,
      bodyResult.data,
      authContext
    );
    if (!updated) {
      return apiError("Question paper not found or access denied", {
        status: NOT_FOUND,
      });
    }

    return apiResponse(bodyResult.data, {
      status: OK,
      message: "PDF annotations saved",
    });
  }
);
