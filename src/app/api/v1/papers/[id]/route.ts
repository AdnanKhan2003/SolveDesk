import { NextRequest } from "next/server";
import { apiResponse, apiError } from "@/lib/api-response";
import { validatePathParams } from "@/lib/api-validator";
import { paperIdParamSchema } from "@/lib/validations/paper";
import {
  getPaperByIdService,
  deletePaperService,
} from "@/services/papers.service";
import { withAuth } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { NOT_FOUND, OK } from "@/constants/http-status";

export const GET = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (request: NextRequest, { params, auth }) => {
    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, paperIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const { id } = paramResult.data;
    const paper = await getPaperByIdService(id, auth);
    if (!paper) {
      return apiError(`Paper with ID "${id}" was not found`, {
        status: NOT_FOUND,
        errors: [{ field: "id", message: "Question paper does not exist or access denied" }],
      });
    }

    return apiResponse(paper, { status: OK, message: "Question paper found" });
  }, { rateLimit: { bucket: "paper:GET", limit: 100 } })
);

export const DELETE = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (request: NextRequest, { params, auth }) => {
    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, paperIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const { id } = paramResult.data;
    await deletePaperService(id, auth);

    return apiResponse({ id }, { status: OK, message: "Question paper deleted successfully" });
  }, { rateLimit: { bucket: "paper:DELETE", limit: 20 } })
);
