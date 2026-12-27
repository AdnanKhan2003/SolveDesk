import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import { validatePathParams } from "@/lib/api-validator";
import { withAuth } from "@/lib/auth-session";
import { idParamSchema } from "@/lib/validations/hierarchy";
import { withErrorHandling } from "@/lib/with-error-handling";
import { deleteAsset, streamAsset } from "@/services/content.service";
import { OK } from "@/constants/http";

export const GET = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (_req: NextRequest, { params, auth }) => {
    const p = validatePathParams(await params, idParamSchema);
    if (!p.success) return p.errorResponse;
    return streamAsset(p.data.id, auth);
  }, { rateLimit: { bucket: "asset:GET", limit: 600 } })
);

export const DELETE = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (_req: NextRequest, { params, auth }) => {
    const p = validatePathParams(await params, idParamSchema);
    if (!p.success) return p.errorResponse;
    await deleteAsset(p.data.id, auth);
    return apiResponse({ id: p.data.id }, { status: OK, message: "Image deleted" });
  }, { rateLimit: { bucket: "asset:DELETE", limit: 60 } })
);
