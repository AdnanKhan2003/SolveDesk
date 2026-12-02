import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import { validateQueryParams } from "@/lib/api-validator";
import { paperSubjectsQuerySchema } from "@/lib/validations/paper";
import { getPaperSubjectsService } from "@/services/papers.service";
import { withAuth } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { OK } from "@/constants/http";

export const GET = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
    const queryResult = validateQueryParams(request, paperSubjectsQuerySchema);
    if (!queryResult.success) return queryResult.errorResponse;

    const subjects = await getPaperSubjectsService(queryResult.data, auth);
    return apiResponse(subjects, { status: OK, message: "Subjects retrieved successfully" });
  }, { rateLimit: { bucket: "paper-subjects:GET", limit: 100 } })
);
