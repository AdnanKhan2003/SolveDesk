import { NextRequest } from "next/server";
import { apiResponse } from "@/lib/api-response";
import { validatePathParams } from "@/lib/api-validator";
import { withAuth } from "@/lib/auth-session";
import { readMultipartFile } from "@/lib/multipart";
import { idParamSchema } from "@/lib/validations/hierarchy";
import { withErrorHandling } from "@/lib/with-error-handling";
import { MAX_PDF_BYTES } from "@/services/files.service";
import { streamResourcePdf, uploadResourcePdf } from "@/services/resources.service";
import { OK } from "@/constants/http";

export const GET = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (_req: NextRequest, { params, auth }) => {
    const p = validatePathParams(await params, idParamSchema);
    if (!p.success) return p.errorResponse;
    return streamResourcePdf(p.data.id, auth);
  }, { rateLimit: { bucket: "resource-pdf:GET", limit: 60 } })
);

export const PUT = withErrorHandling<{ id: string }>(
  withAuth<{ id: string }>(async (req: NextRequest, { params, auth }) => {
    const p = validatePathParams(await params, idParamSchema);
    if (!p.success) return p.errorResponse;
    const upload = await readMultipartFile(req, MAX_PDF_BYTES);
    if (!upload.ok) return upload.response;
    const resource = await uploadResourcePdf(p.data.id, upload.bytes, auth);
    return apiResponse(resource, { status: OK, message: "PDF uploaded" });
  }, { rateLimit: { bucket: "resource-pdf:PUT", limit: 10 } })
);
