import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { validateJsonBody, validatePathParams } from "@/lib/api-validator";
import { paperIdParamSchema, updatePaperSchema } from "@/lib/validations/paper";
import {
  getPaperByIdService,
  updatePaperService,
  deletePaperService,
} from "@/services/papers.service";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { FORBIDDEN, NOT_FOUND, OK } from "@/constants/http-status";

export const GET = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 100);
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, paperIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const { id } = paramResult.data;
    const authContext = await getAuthSession(request);
    const paper = await getPaperByIdService(id, authContext);
    if (!paper) {
      return apiError(`Paper with ID "${id}" was not found`, {
        status: NOT_FOUND,
        errors: [{ field: "id", message: "Question paper does not exist or access denied" }],
      });
    }

    return apiResponse(paper, { status: OK, message: "Question paper found" });
  }
);

export const PATCH = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 40);
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, paperIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const bodyResult = await validateJsonBody(request, updatePaperSchema);
    if (!bodyResult.success) {
      return bodyResult.errorResponse;
    }

    const { id } = paramResult.data;
    const authContext = await getAuthSession(request);
    const updated = await updatePaperService(id, bodyResult.data, authContext);
    if (!updated) {
      return apiError(`Paper with ID "${id}" not found or unauthorized`, {
        status: NOT_FOUND,
        errors: [{ field: "id", message: "Question paper does not exist or access denied" }],
      });
    }

    return apiResponse(updated, {
      status: OK,
      message: "Question paper updated successfully",
    });
  }
);

export const DELETE = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 20);
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, paperIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const { id } = paramResult.data;
    const authContext = await getAuthSession(request);
    const deleted = await deletePaperService(id, authContext);
    if (!deleted) {
      return apiError(`Paper with ID "${id}" could not be deleted`, {
        status: FORBIDDEN,
      });
    }

    return apiResponse({ id }, { status: OK, message: "Question paper deleted successfully" });
  }
);
