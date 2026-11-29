import { NextRequest } from "next/server";
import { z } from "zod";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import { validateJsonBody } from "@/lib/api-validator";
import { withErrorHandling } from "@/lib/with-error-handling";
import { getAuthSession } from "@/lib/auth-session";
import {
  updateUserProfileService,
  getUserProfileService,
} from "@/services/user.service";
import {
  INTERNAL_SERVER_ERROR,
  NOT_FOUND,
  OK,
  UNAUTHORIZED,
} from "@/constants/http-status";

const updateProfileSchema = z.strictObject({
  name: z.string().trim().min(1, "Name is required").max(100),
  targetExam: z.string().trim().max(150).optional().default(""),
  targetScore: z.string().trim().max(100).optional().default(""),
});

/**
 * Controller: GET current authenticated user profile
 */
export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 60);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const authContext = await getAuthSession(request);
  if (!authContext) {
    return apiError("Unauthorized. Please sign in to view your profile.", {
      status: UNAUTHORIZED,
    });
  }

  const profile = await getUserProfileService(authContext.userId);
  if (!profile) {
    return apiError("User profile not found", { status: NOT_FOUND });
  }

  return apiResponse(profile, { status: OK, message: "Profile retrieved successfully" });
});

/**
 * Controller: PATCH current authenticated user profile
 */
export const PATCH = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 30);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  const authContext = await getAuthSession(request);
  if (!authContext) {
    return apiError("Unauthorized. Please sign in to update your profile.", {
      status: UNAUTHORIZED,
    });
  }

  const bodyResult = await validateJsonBody(request, updateProfileSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const updated = await updateUserProfileService(
    authContext.userId,
    bodyResult.data
  );

  if (!updated) {
    return apiError("Failed to update profile", {
      status: INTERNAL_SERVER_ERROR,
    });
  }

  return apiResponse(updated, {
    status: OK,
    message: "Profile and target exam settings updated successfully",
  });
});
