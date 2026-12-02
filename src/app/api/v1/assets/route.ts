import { NextRequest } from "next/server";
import { apiError, apiResponse, formatZodErrors } from "@/lib/api-response";
import { withAuth } from "@/lib/auth-session";
import { readMultipartFile } from "@/lib/multipart";
import { assetMetaSchema } from "@/lib/validations/hierarchy";
import { withErrorHandling } from "@/lib/with-error-handling";
import { createAsset } from "@/services/content.service";
import { MAX_IMAGE_BYTES } from "@/services/files.service";
import { BAD_REQUEST, CREATED } from "@/constants/http";

export const POST = withErrorHandling(
  withAuth(async (req: NextRequest, { auth }) => {
    const upload = await readMultipartFile(req, MAX_IMAGE_BYTES);
    if (!upload.ok) return upload.response;

    let meta: unknown;
    try {
      meta = JSON.parse(String(upload.form.get("meta") ?? "{}"));
    } catch {
      return apiError("The meta field must be a JSON string", { status: BAD_REQUEST });
    }
    const parsed = assetMetaSchema.safeParse(meta);
    if (!parsed.success) {
      return apiError("Invalid image metadata", { status: BAD_REQUEST, errors: formatZodErrors(parsed.error) });
    }

    const asset = await createAsset(parsed.data, upload.bytes, auth);
    return apiResponse(asset, { status: CREATED, message: "Image uploaded" });
  }, { rateLimit: { bucket: "assets:POST", limit: 60 } })
);
