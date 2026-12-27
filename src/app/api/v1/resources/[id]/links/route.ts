import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import { validateJsonBody, validatePathParams } from "@/lib/api-validator";
import { withAuth } from "@/lib/auth-session";
import { idParamSchema, resourceLinksSchema } from "@/lib/validations/hierarchy";
import { withErrorHandling } from "@/lib/with-error-handling";
import { setResourceLinks } from "@/services/resources.service";
import { OK } from "@/constants/http";

export const PUT = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (req: NextRequest, { params, auth }) => {
    const p = validatePathParams(await params, idParamSchema);
    if (!p.success) return p.errorResponse;
    const body = await validateJsonBody(req, resourceLinksSchema);
    if (!body.success) return body.errorResponse;
    const resource = await setResourceLinks(p.data.id, body.data.links, auth);
    return apiResponse(resource, { status: OK, message: "Links updated" });
  }, { rateLimit: { bucket: "resource-links:PUT", limit: 60 } })
);
