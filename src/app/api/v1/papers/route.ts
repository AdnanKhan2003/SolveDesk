import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import {
  validateJsonBody,
  validateQueryParams,
} from "@/lib/api-validator";
import { createPaperSchema, paperQuerySchema } from "@/lib/validations/paper";
import {
  getPapersService,
  createPaperService,
} from "@/services/papers.service";
import { withAuth } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { CREATED, OK } from "@/constants/http-status";

export const GET = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
  const queryResult = validateQueryParams(request, paperQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

    const { papers, total } = await getPapersService(queryResult.data, auth);
    const res = apiResponse(papers, {
      status: OK,
      message: "Question papers retrieved successfully",
    });
    res.headers.set("X-Total-Count", String(total));
    return res;
  }, { rateLimit: { bucket: "papers:GET", limit: 100 } })
);

export const POST = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
  const bodyResult = await validateJsonBody(request, createPaperSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

    const newPaper = await createPaperService(bodyResult.data, auth);
  return apiResponse(newPaper, {
    status: CREATED,
    message: "Question paper created successfully",
  });
  }, { rateLimit: { bucket: "papers:POST", limit: 30 } })
);
