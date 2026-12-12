import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { validateJsonBody, validatePathParams } from "@/lib/api-validator";
import {
  courseIdParamSchema,
  updateCourseSchema,
} from "@/lib/validations/course";
import {
  getCourseByIdService,
  updateCourseService,
  deleteCourseService,
} from "@/services/courses.service";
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
    const paramResult = validatePathParams(rawParams, courseIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    const course = await getCourseByIdService(paramResult.data.id, authContext);
    if (!course) {
      return apiError("Course not found", {
        status: NOT_FOUND,
        errors: [{ field: "id", message: "Course does not exist or access denied" }],
      });
    }

    return apiResponse(course, {
      status: OK,
      message: "Course retrieved successfully",
    });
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
    const paramResult = validatePathParams(rawParams, courseIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const bodyResult = await validateJsonBody(request, updateCourseSchema);
    if (!bodyResult.success) {
      return bodyResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    const updated = await updateCourseService(
      paramResult.data.id,
      bodyResult.data,
      authContext
    );
    if (!updated) {
      return apiError("Course not found or unauthorized", {
        status: NOT_FOUND,
        errors: [{ field: "id", message: "Course does not exist or access denied" }],
      });
    }

    return apiResponse(updated, {
      status: OK,
      message: "Course updated successfully",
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
    const paramResult = validatePathParams(rawParams, courseIdParamSchema);
    if (!paramResult.success) {
      return paramResult.errorResponse;
    }

    const authContext = await getAuthSession(request);
    const deleted = await deleteCourseService(paramResult.data.id, authContext);
    if (!deleted) {
      return apiError("Course not found or unauthorized", {
        status: NOT_FOUND,
        errors: [{ field: "id", message: "Course does not exist or access denied" }],
      });
    }

    return apiResponse(
      { id: paramResult.data.id, deleted: true },
      { status: OK, message: "Course deleted successfully" }
    );
  }
);
