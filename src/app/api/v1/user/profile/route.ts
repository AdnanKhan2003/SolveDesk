import { NextRequest } from "next/server";
import { z } from "zod";
import { apiResponse, apiError } from "@/lib/api-response";
import { validateJsonBody } from "@/lib/api-validator";
import { withErrorHandling } from "@/lib/with-error-handling";
import { withAuth } from "@/lib/auth-session";
import {
  updateUserProfileService,
  getUserProfileService,
} from "@/services/user.service";
import {
  INTERNAL_SERVER_ERROR,
  NOT_FOUND,
  OK,
} from "@/constants/http-status";

const updateProfileSchema = z.strictObject({
  name: z.string().trim().min(1, "Name is required").max(100),
  targetExam: z.string().trim().max(150).optional().default(""),
  targetScore: z.string().trim().max(100).optional().default(""),
});

/**
 * Controller: GET current authenticated user profile
 */
export const GET = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
    const profile = await getUserProfileService(auth.userId);
    if (!profile) {
      return apiError("User profile not found", { status: NOT_FOUND });
    }

    return apiResponse(profile, { status: OK, message: "Profile retrieved successfully" });
  }, { rateLimit: { bucket: "profile:GET", limit: 60 } })
);

/**
 * Controller: PATCH current authenticated user profile
 */
export const PATCH = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
    const bodyResult = await validateJsonBody(request, updateProfileSchema);
    if (!bodyResult.success) {
      return bodyResult.errorResponse;
    }

    const updated = await updateUserProfileService(auth.userId, bodyResult.data);
    if (!updated) {
      return apiError("Failed to update profile", { status: INTERNAL_SERVER_ERROR });
    }

    return apiResponse(updated, {
      status: OK,
      message: "Profile and target exam settings updated successfully",
    });
  }, { rateLimit: { bucket: "profile:PATCH", limit: 30 } })
);
