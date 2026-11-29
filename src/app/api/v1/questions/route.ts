import { NextRequest } from "next/server";
import { apiLimiter } from "@/lib/rate-limit";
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

export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 120);
  if (!rate.success) {
    return apiError("Too many requests.", { status: 429 });
  }

  // 13-layer Query Validation
  const queryResult = validateQueryParams(request, questionsQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const { paperId } = queryResult.data;
  const questions = await getQuestionsByPaperService(paperId);

  return apiResponse(questions, {
    message: "Questions retrieved successfully",
  });
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 60);
  if (!rate.success) {
    return apiError("Too many requests.", { status: 429 });
  }

  // 13-layer Body Validation for Question Creation (e.g. Snipping)
  const bodyResult = await validateJsonBody(request, createQuestionSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const newQuestion = await createQuestionService(bodyResult.data);
  return apiResponse(newQuestion, {
    status: 201,
    message: "Question recorded successfully",
  });
});

export const PATCH = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 60);
  if (!rate.success) {
    return apiError("Too many requests.", { status: 429 });
  }

  // 13-layer Body Validation
  const bodyResult = await validateJsonBody(request, updateQuestionStatusSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const { questionId, status } = bodyResult.data;
  const updated = await updateQuestionStatusService(questionId, status);
  if (!updated) {
    return apiError(`Question with ID "${questionId}" does not exist`, {
      status: 404,
    });
  }

  return apiResponse(updated, {
    message: "Question status updated successfully",
  });
});
