import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { validateJsonBody, validatePathParams } from "@/lib/api-validator";
import {
  subjectIdParamSchema,
  updateSubjectSchema,
} from "@/lib/validations/subject";
import {
  getSubjectByIdService,
  updateSubjectService,
  deleteSubjectService,
} from "@/services/subjects.service";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { NOT_FOUND, OK } from "@/constants/http-status";

export const GET = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 100);
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, subjectIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    const subject = await getSubjectByIdService(paramResult.data.id, authContext);
    if (!subject) {
      return apiError("Subject not found", {
        status: NOT_FOUND,
        errors: [{ field: "id", message: "Subject does not exist or access denied" }],
      });
    }

    return apiResponse(subject, {
      status: OK,
      message: "Subject retrieved successfully",
    });
  }
);

export const PATCH = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 60);
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, subjectIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const bodyResult = await validateJsonBody(request, updateSubjectSchema);
    if (!bodyResult.success) {
      return bodyResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    const updated = await updateSubjectService(
      paramResult.data.id,
      bodyResult.data,
      authContext
    );
    if (!updated) {
      return apiError("Subject not found or unauthorized", {
        status: NOT_FOUND,
        errors: [{ field: "id", message: "Subject does not exist or access denied" }],
      });
    }

    return apiResponse(updated, {
      status: OK,
      message: "Subject updated successfully",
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
    const paramResult = validatePathParams(rawParams, subjectIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    const deleted = await deleteSubjectService(paramResult.data.id, authContext);
    if (!deleted) {
      return apiError("Subject not found or unauthorized", {
        status: NOT_FOUND,
        errors: [{ field: "id", message: "Subject does not exist or access denied" }],
      });
    }

    return apiResponse(
      { id: paramResult.data.id, deleted: true },
      { status: OK, message: "Subject deleted successfully" }
    );
  }
);
