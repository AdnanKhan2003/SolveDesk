import { NextRequest } from "next/server";
import { apiResponse, apiError } from "@/lib/api-response";
import {
  validateJsonBody,
  validateQueryParams,
} from "@/lib/api-validator";
import {
  questionsQuerySchema,
  updateQuestionStatusSchema,
  createQuestionSchema,
} from "@/lib/validations/question";
import {
  getQuestionsByPaperService,
  updateQuestionStatusService,
  createQuestionService,
} from "@/services/questions.service";
import { withErrorHandling } from "@/lib/with-error-handling";
import { withAuth } from "@/lib/auth-session";
import {
  CREATED,
  NOT_FOUND,
  OK,
} from "@/constants/http-status";

export const GET = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
  // 13-layer Query Validation
  const queryResult = validateQueryParams(request, questionsQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const { paperId } = queryResult.data;
  const questions = await getQuestionsByPaperService(paperId, auth);

  return apiResponse(questions, {
    status: OK,
    message: "Questions retrieved successfully",
  });
  }, { rateLimit: { bucket: "questions:GET", limit: 120 } })
);

export const POST = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
  // 13-layer Body Validation for Question Creation (e.g. Snipping)
  const bodyResult = await validateJsonBody(request, createQuestionSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const newQuestion = await createQuestionService(bodyResult.data, auth);
  return apiResponse(newQuestion, {
    status: CREATED,
    message: "Question recorded successfully",
  });
  }, { rateLimit: { bucket: "questions:POST", limit: 60 } })
);

export const PATCH = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
  // 13-layer Body Validation
  const bodyResult = await validateJsonBody(request, updateQuestionStatusSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const { questionId, status } = bodyResult.data;
  const updated = await updateQuestionStatusService(questionId, status, auth);
  if (!updated) {
    return apiError(`Question with ID "${questionId}" does not exist`, {
      status: NOT_FOUND,
    });
  }

  return apiResponse(updated, {
    status: OK,
    message: "Question status updated successfully",
  });
  }, { rateLimit: { bucket: "questions:PATCH", limit: 60 } })
);
