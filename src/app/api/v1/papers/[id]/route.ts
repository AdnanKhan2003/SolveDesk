import { NextRequest } from "next/server";
import { apiLimiter } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { validatePathParams } from "@/lib/api-validator";
import { paperIdParamSchema } from "@/lib/validations/paper";
import {
  getPaperByIdService,
  deletePaperService,
} from "@/services/papers.service";
import { withErrorHandling } from "@/lib/with-error-handling";

export const GET = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, paperIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const { id } = paramResult.data;
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 100);
    if (!rate.success) {
      return apiError("Too many requests.", { status: 429 });
    }

    const paper = await getPaperByIdService(id);
    if (!paper) {
      return apiError(`Paper with ID "${id}" was not found`, {
        status: 404,
        errors: [{ field: "id", message: "Question paper does not exist" }],
      });
    }

    return apiResponse(paper, { message: "Question paper found" });
  }
);

export const DELETE = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, paperIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const { id } = paramResult.data;
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 20);
    if (!rate.success) {
      return apiError("Too many requests.", { status: 429 });
    }

    const deleted = await deletePaperService(id);
    if (!deleted) {
      return apiError(`Paper with ID "${id}" could not be deleted`, {
        status: 404,
      });
    }

    return apiResponse({ id }, { message: "Question paper deleted successfully" });
  }
);
