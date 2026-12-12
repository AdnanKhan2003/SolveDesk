import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { validateJsonBody, validatePathParams } from "@/lib/api-validator";
import {
  createSubjectNoteSchema,
  subjectIdParamSchema,
} from "@/lib/validations/subject";
import {
  getSubjectNotesService,
  createSubjectNoteService,
} from "@/services/subjects.service";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { CREATED, NOT_FOUND, OK } from "@/constants/http-status";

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
    const notes = await getSubjectNotesService(paramResult.data.id, authContext);

    return apiResponse(notes, {
      status: OK,
      message: "Subject topic notes retrieved successfully",
    });
  }
);

export const POST = withErrorHandling<{ id: string }>(
  async (request: NextRequest, { params }) => {
    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    const rate = await apiLimiter.check(ip, 40);
    if (!rate.success) {
      return rateLimitExceededResponse(rate.reset);
    }

    const rawParams = await params;
    const paramResult = validatePathParams(rawParams, subjectIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const bodyResult = await validateJsonBody(request, createSubjectNoteSchema);
    if (!bodyResult.success) {
      return bodyResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    const note = await createSubjectNoteService(
      paramResult.data.id,
      bodyResult.data,
      authContext
    );

    if (!note) {
      return apiError("Subject not found or access denied", {
        status: NOT_FOUND,
        errors: [{ field: "id", message: "Subject does not exist or access denied" }],
      });
    }

    return apiResponse(note, {
      status: CREATED,
      message: "Subject topic note created successfully",
    });
  }
);
