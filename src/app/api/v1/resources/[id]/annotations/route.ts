import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import { validateJsonBody, validatePathParams } from "@/lib/api-validator";
import { withAuth } from "@/lib/auth-session";
import { annotationsSaveSchema, MAX_ANNOTATIONS_BODY_BYTES } from "@/lib/validations/annotations";
import { idParamSchema } from "@/lib/validations/hierarchy";
import { withErrorHandling } from "@/lib/with-error-handling";
import { getResourceAnnotations, saveResourceAnnotations } from "@/services/resources.service";
import { OK } from "@/constants/http";

export const GET = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (_req: NextRequest, { params, auth }) => {
    const p = validatePathParams(await params, idParamSchema);
    if (!p.success) return p.errorResponse;
    const doc = await getResourceAnnotations(p.data.id, auth);
    return apiResponse(doc, { status: OK, message: "Annotations retrieved" });
  }, { rateLimit: { bucket: "resource-annotations:GET", limit: 120 } })
);

export const PUT = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (req: NextRequest, { params, auth }) => {
    const p = validatePathParams(await params, idParamSchema);
    if (!p.success) return p.errorResponse;
    const body = await validateJsonBody(req, annotationsSaveSchema, MAX_ANNOTATIONS_BODY_BYTES);
    if (!body.success) return body.errorResponse;
    const doc = await saveResourceAnnotations(p.data.id, body.data, auth);
    return apiResponse(doc, { status: OK, message: "Annotations saved" });
  }, { rateLimit: { bucket: "resource-annotations:PUT", limit: 120 } })
);
