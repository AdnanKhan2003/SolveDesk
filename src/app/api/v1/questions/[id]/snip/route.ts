import { NextRequest } from "next/server";
import { validatePathParams } from "@/lib/api-validator";
import { questionIdParamSchema } from "@/lib/validations/question";
import { withAuth } from "@/lib/auth-session";
import { withErrorHandling } from "@/lib/with-error-handling";
import { getQuestionSnipService } from "@/services/files.service";

export const GET = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (_request: NextRequest, { params, auth }) => {
    const paramResult = validatePathParams(await params, questionIdParamSchema);
    if (!paramResult.success) return paramResult.errorResponse;

    return getQuestionSnipService(paramResult.data.id, auth);
  }, { rateLimit: { bucket: "question-snip:GET", limit: 300 } })
);
