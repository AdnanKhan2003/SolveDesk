import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import { validateJsonBody } from "@/lib/api-validator";
import { withAuth } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { courseCreateSchema } from "@/lib/validations/hierarchy";
import { createCourse, listCourses } from "@/services/hierarchy.service";
import { CREATED, OK } from "@/constants/http";

export const GET = withErrorHandling(
  withAuth(async (_req: NextRequest, { auth }) => {
    return apiResponse(await listCourses(auth), { status: OK, message: "Courses retrieved" });
  }, { rateLimit: { bucket: "courses:GET", limit: 200 } })
);

export const POST = withErrorHandling(
  withAuth(async (req: NextRequest, { auth }) => {
    const body = await validateJsonBody(req, courseCreateSchema);
    if (!body.success) return body.errorResponse;
    return apiResponse(await createCourse(body.data, auth), { status: CREATED, message: "Course created" });
  }, { rateLimit: { bucket: "courses:POST", limit: 30 } })
);
