import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse } from "@/lib/api-response";
import { validateJsonBody } from "@/lib/api-validator";
import { createCourseSchema } from "@/lib/validations/course";
import {
  getCoursesService,
  createCourseService,
} from "@/services/courses.service";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { CREATED, OK } from "@/constants/http-status";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 100);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const authContext = await getAuthSession(request);
  const watcherParam = request.nextUrl.searchParams.get("watcherAll");
  const watcherAll =
    watcherParam === "false" ? false : watcherParam === "true" ? true : undefined;
  const courses = await getCoursesService(authContext, watcherAll);
  return apiResponse(courses, {
    status: OK,
    message: "Courses retrieved successfully",
  });
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 30);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const bodyResult = await validateJsonBody(request, createCourseSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const authContext = await getAuthSession(request);
  const course = await createCourseService(bodyResult.data, authContext);
  return apiResponse(course, {
    status: CREATED,
    message: "Course created successfully",
  });
});
