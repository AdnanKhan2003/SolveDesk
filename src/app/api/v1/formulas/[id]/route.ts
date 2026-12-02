import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import { validateJsonBody, validatePathParams } from "@/lib/api-validator";
import { withAuth } from "@/lib/auth-session";
import { formulaUpdateSchema, idParamSchema } from "@/lib/validations/hierarchy";
import { withErrorHandling } from "@/lib/with-error-handling";
import { deleteFormula, updateFormula } from "@/services/content.service";
import { OK } from "@/constants/http";

export const PATCH = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (req: NextRequest, { params, auth }) => {
    const p = validatePathParams(await params, idParamSchema);
    if (!p.success) return p.errorResponse;
    const body = await validateJsonBody(req, formulaUpdateSchema);
    if (!body.success) return body.errorResponse;
    return apiResponse(await updateFormula(p.data.id, body.data, auth), { status: OK, message: "Formula updated" });
  }, { rateLimit: { bucket: "formula:PATCH", limit: 120 } })
);

export const DELETE = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (_req: NextRequest, { params, auth }) => {
    const p = validatePathParams(await params, idParamSchema);
    if (!p.success) return p.errorResponse;
    await deleteFormula(p.data.id, auth);
    return apiResponse({ id: p.data.id }, { status: OK, message: "Formula deleted" });
  }, { rateLimit: { bucket: "formula:DELETE", limit: 60 } })
);
