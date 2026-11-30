import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import {
  validateJsonBody,
  validateQueryParams,
} from "@/lib/api-validator";
import {
  formulaQuerySchema,
  deleteFormulaQuerySchema,
  saveFormulaSchema,
} from "@/lib/validations/note";
import {
  getFormulasByPaperService,
  saveFormulaService,
  deleteFormulaService,
} from "@/services/notes.service";
import { withErrorHandling } from "@/lib/with-error-handling";
import { withAuth } from "@/lib/auth-session";
import {
  CREATED,
  OK,
} from "@/constants/http-status";

export const GET = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
  // 13-layer Query Validation
  const queryResult = validateQueryParams(request, formulaQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const { paperId } = queryResult.data;
  const formulas = await getFormulasByPaperService(paperId, auth);
  return apiResponse(formulas, {
    status: OK,
    message: "Formulas retrieved successfully",
  });
  }, { rateLimit: { bucket: "formulas:GET", limit: 120 } })
);

export const POST = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
  // 13-layer Body Validation (Transport, Size, Syntactic JSON, Strict Schema, Sanitization)
  const bodyResult = await validateJsonBody(request, saveFormulaSchema);
  if (!bodyResult.success) {
    return bodyResult.errorResponse;
  }

  const saved = await saveFormulaService(bodyResult.data, auth);
  return apiResponse(saved, {
    status: CREATED,
    message: "Formula pinned successfully",
  });
  }, { rateLimit: { bucket: "formulas:POST", limit: 60 } })
);

export const DELETE = withErrorHandling(
  withAuth(async (request: NextRequest, { auth }) => {
  // 13-layer Query Validation for Deletion Target
  const queryResult = validateQueryParams(request, deleteFormulaQuerySchema);
  if (!queryResult.success) {
    return queryResult.errorResponse;
  }

  const { id } = queryResult.data;
  await deleteFormulaService(id, auth);

  return apiResponse({ id }, { status: OK, message: "Formula deleted successfully" });
  }, { rateLimit: { bucket: "formulas:DELETE", limit: 30 } })
);
