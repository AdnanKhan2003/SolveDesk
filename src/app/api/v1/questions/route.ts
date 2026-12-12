import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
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
import {
  CREATED,
  NOT_FOUND,
  OK,
} from "@/constants/http-status";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 120);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  // 13-layer Query Validation
  const queryResult = validateQueryParams(request, questionsQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const { paperId } = queryResult.data;
  const questions = await getQuestionsByPaperService(paperId);

  return apiResponse(questions, {
    status: OK,
    message: "Questions retrieved successfully",
  });
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 60);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  // 13-layer Body Validation for Question Creation (e.g. Snipping)
  const bodyResult = await validateJsonBody(request, createQuestionSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const newQuestion = await createQuestionService(bodyResult.data);
  return apiResponse(newQuestion, {
    status: CREATED,
    message: "Question recorded successfully",
  });
});

export const PATCH = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 60);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  // 13-layer Body Validation
  const bodyResult = await validateJsonBody(request, updateQuestionStatusSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const { questionId, status, questionNumber } = bodyResult.data;
  const updated = await updateQuestionStatusService(questionId, {
    status,
    questionNumber,
  });
  if (!updated) {
    return apiError(`Question with ID "${questionId}" does not exist`, {
      status: NOT_FOUND,
    });
  }

  return apiResponse(updated, {
    status: OK,
    message: "Question status updated successfully",
  });
});
