import { NextRequest } from "next/server";
import { apiLimiter, rateLimitExceededResponse } from "@/lib/rate-limit";
import { apiResponse, apiError } from "@/lib/api-response";
import {
  validateJsonBody,
  validateQueryParams,
} from "@/lib/api-validator";
import { createPaperSchema, paperQuerySchema } from "@/lib/validations/paper";
import {
  getPapersService,
  createPaperService,
} from "@/services/papers.service";
import { getAuthSession } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { CREATED, OK } from "@/constants/http-status";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 100);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  // 13-layer query validation
  const queryResult = validateQueryParams(request, paperQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const authContext = await getAuthSession(request);
  const papers = await getPapersService(queryResult.data, authContext);
  return apiResponse(papers, {
    status: OK,
    message: "Question papers retrieved successfully",
  });
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
  const rate = await apiLimiter.check(ip, 30);
  if (!rate.success) {
    return rateLimitExceededResponse(rate.reset);
  }

  // 13-layer payload validation
  const bodyResult = await validateJsonBody(request, createPaperSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const authContext = await getAuthSession(request);
  const newPaper = await createPaperService(bodyResult.data, authContext);
  return apiResponse(newPaper, {
    status: CREATED,
    message: "Question paper created successfully",
  });
});
