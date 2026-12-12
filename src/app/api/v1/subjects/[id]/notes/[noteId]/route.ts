import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { validateJsonBody, validatePathParams } from "@/lib/api-validator";
import {
  subjectNoteParamSchema,
  updateSubjectNoteSchema,
} from "@/lib/validations/subject";
import {
  updateSubjectNoteService,
  deleteSubjectNoteService,
} from "@/services/subjects.service";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { NOT_FOUND, OK } from "@/constants/http-status";

export const PATCH = withErrorHandling<{ id: string; noteId: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 60);
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, subjectNoteParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const bodyResult = await validateJsonBody(request, updateSubjectNoteSchema);
    if (!bodyResult.success) {
      return bodyResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    const updated = await updateSubjectNoteService(
      paramResult.data.id,
      paramResult.data.noteId,
      bodyResult.data,
      authContext
    );

    if (!updated) {
      return apiError("Topic note not found or unauthorized", {
        status: NOT_FOUND,
        errors: [{ field: "noteId", message: "Topic note does not exist or access denied" }],
      });
    }

    return apiResponse(updated, {
      status: OK,
      message: "Topic note updated successfully",
    });
  }
);

export const DELETE = withErrorHandling<{ id: string; noteId: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 30);
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, subjectNoteParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    const deleted = await deleteSubjectNoteService(
      paramResult.data.id,
      paramResult.data.noteId,
      authContext
    );

    if (!deleted) {
      return apiError("Topic note not found or unauthorized", {
        status: NOT_FOUND,
        errors: [{ field: "noteId", message: "Topic note does not exist or access denied" }],
      });
    }

    return apiResponse(
      { id: paramResult.data.noteId, deleted: true },
      { status: OK, message: "Topic note deleted successfully" }
    );
  }
);
