import { NextRequest } from "next/server";
import { apiError } from "@/lib/api-response";
import { BAD_REQUEST, PAYLOAD_TOO_LARGE, UNSUPPORTED_MEDIA_TYPE } from "@/constants/http";

export async function readMultipartFile(
  request: NextRequest,
  maxBytes: number
): Promise<{ ok: true; bytes: Buffer; form: FormData } | { ok: false; response: Response }> {
  if (!(request.headers.get("content-type") || "").startsWith("multipart/form-data")) {
    return {
      ok: false,
      response: apiError("Expected multipart/form-data with a 'file' field", { status: UNSUPPORTED_MEDIA_TYPE }),
    };
  }
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > maxBytes + 64 * 1024) {
    return {
      ok: false,
      response: apiError(`File is larger than ${Math.round(maxBytes / (1024 * 1024))} MB`, {
        status: PAYLOAD_TOO_LARGE,
      }),
    };
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return { ok: false, response: apiError("Missing 'file' field", { status: BAD_REQUEST }) };
  }
  return { ok: true, bytes: Buffer.from(await file.arrayBuffer()), form };
}
