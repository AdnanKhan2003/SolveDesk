import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { validateJsonBody, validateQueryParams } from "@/lib/api-validator";
import {
  createSubjectSchema,
  subjectQuerySchema,
} from "@/lib/validations/subject";
import {
  getSubjectsService,
  createSubjectService,
} from "@/services/subjects.service";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { CREATED, NOT_FOUND, OK } from "@/constants/http-status";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 100);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const queryResult = validateQueryParams(request, subjectQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const authContext = await getAuthSession(request);
  const subjects = await getSubjectsService(
    queryResult.data.courseId,
    authContext
  );
  return apiResponse(subjects, {
    status: OK,
    message: "Subjects retrieved successfully",
  });
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 30);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const bodyResult = await validateJsonBody(request, createSubjectSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const authContext = await getAuthSession(request);
  const subject = await createSubjectService(bodyResult.data, authContext);
  if (!subject) {
    return apiError("Parent course not found or access denied", {
      status: NOT_FOUND,
      errors: [{ field: "courseId", message: "Course does not exist or access denied" }],
    });
  }

  return apiResponse(subject, {
    status: CREATED,
    message: "Subject created successfully",
  });
});
