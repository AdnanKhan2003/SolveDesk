import { NextRequest } from "next/server";
import { z } from "zod";
import { apiResponse, apiError } from "@/lib/api-response";
import { validateJsonBody } from "@/lib/api-validator";
import { withErrorHandling } from "@/lib/with-error-handling";
import { getAuthSession } from "@/lib/auth-session";
import {
  updateUserProfileService,
  getUserProfileService,
} from "@/services/user.service";

const updateProfileSchema = z.strictObject({
  name: z.string().trim().min(1, "Name is required").max(100),
  targetExam: z.string().trim().max(150).optional().default(""),
  targetScore: z.string().trim().max(100).optional().default(""),
});

/**
 * Controller: GET current authenticated user profile
 */
export const GET = withErrorHandling(async (request: NextRequest) => {
  const authContext = await getAuthSession(request);
  if (!authContext) {
    return apiError("Unauthorized. Please sign in to view your profile.", {
      status: 401,
    });
  }

  const profile = await getUserProfileService(authContext.userId);
  if (!profile) {
    return apiError("User profile not found", { status: 404 });
  }

  return apiResponse(profile, { message: "Profile retrieved successfully" });
});

/**
 * Controller: PATCH current authenticated user profile
 */
export const PATCH = withErrorHandling(async (request: NextRequest) => {
  const authContext = await getAuthSession(request);
  if (!authContext) {
    return apiError("Unauthorized. Please sign in to update your profile.", {
      status: 401,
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
    return apiError("Failed to update profile", { status: 500 });
  }

  return apiResponse(updated, {
    message: "Profile and target exam settings updated successfully",
  });
});
