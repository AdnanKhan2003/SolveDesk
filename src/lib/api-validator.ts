import { NextRequest } from "next/server";
import { ZodSchema } from "zod";
import { apiError, formatZodErrors } from "@/lib/api-response";
import {
  BAD_REQUEST,
  PAYLOAD_TOO_LARGE,
  UNSUPPORTED_MEDIA_TYPE,
} from "@/constants/http";

const DEFAULT_MAX_BODY_BYTES = 2 * 1024 * 1024;

// Postgres rejects NUL in text columns. XSS is handled at render time, not here.
export function stripNullBytes<T>(value: T): T {
  if (typeof value === "string") {
    return value.replace(/\0/g, "") as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripNullBytes(item)) as unknown as T;
  }
  if (typeof value === "object" && value !== null) {
    // fromEntries, so a "__proto__" key can't replace the prototype
    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [key, stripNullBytes(val)])
    ) as T;
  }
  return value;
}

export function validateTransport(
  request: NextRequest,
  maxBytes: number = DEFAULT_MAX_BODY_BYTES
): { errorResponse: Response } | null {
  const method = request.method.toUpperCase();
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return {
        errorResponse: apiError(
          "Unsupported Media Type: Content-Type must be application/json",
          {
            status: UNSUPPORTED_MEDIA_TYPE,
            errors: [
              {
                field: "headers.content-type",
                message: "Expected application/json",
              },
            ],
          }
        ),
      };
    }

    const contentLength = request.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > maxBytes) {
      return {
        errorResponse: apiError(
          `Payload Too Large: maximum allowed size is ${Math.round(
            maxBytes / (1024 * 1024)
          )}MB`,
          {
            status: PAYLOAD_TOO_LARGE,
            errors: [
              {
                field: "headers.content-length",
                message: "Payload size limit exceeded",
              },
            ],
          }
        ),
      };
    }
  }
  return null;
}

// Content-Length can be missing or wrong, so the limit is enforced on the bytes actually read
async function readBodyWithLimit(request: NextRequest, maxBytes: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function validateJsonBody<T>(
  request: NextRequest,
  schema: ZodSchema<T>,
  maxBytes: number = DEFAULT_MAX_BODY_BYTES
): Promise<{ success: true; data: T } | { success: false; errorResponse: Response }> {
  const transportError = validateTransport(request, maxBytes);
  if (transportError) {
    return { success: false, ...transportError };
  }

  let rawBodyText: string;
  try {
    const text = await readBodyWithLimit(request, maxBytes);
    if (text === null) {
      return {
        success: false,
        errorResponse: apiError(
          `Payload Too Large: maximum allowed size is ${Math.round(maxBytes / (1024 * 1024))}MB`,
          {
            status: PAYLOAD_TOO_LARGE,
            errors: [{ field: "body", message: "Payload size limit exceeded" }],
          }
        ),
      };
    }
    rawBodyText = text;
  } catch {
    return {
      success: false,
      errorResponse: apiError("Unable to read request payload stream", {
        status: BAD_REQUEST,
        errors: [{ field: "body", message: "Failed to read request stream" }],
      }),
    };
  }

  if (!rawBodyText || rawBodyText.trim() === "") {
    return {
      success: false,
      errorResponse: apiError("Request body cannot be empty", {
        status: BAD_REQUEST,
        errors: [{ field: "body", message: "Expected a JSON payload" }],
      }),
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBodyText);
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : "Invalid JSON syntax";
    return {
      success: false,
      errorResponse: apiError("Syntactic error: Malformed JSON payload", {
        status: BAD_REQUEST,
        errors: [{ field: "body", message: errorMessage }],
      }),
    };
  }

  const sanitized = stripNullBytes(parsedJson);
  const result = schema.safeParse(sanitized);

  if (!result.success) {
    return {
      success: false,
      errorResponse: apiError("Schema validation failed", {
        status: BAD_REQUEST,
        errors: formatZodErrors(result.error),
      }),
    };
  }

  return { success: true, data: result.data };
}

export function validateQueryParams<T>(
  request: NextRequest,
  schema: ZodSchema<T>
): { success: true; data: T } | { success: false; errorResponse: Response } {
  const { searchParams } = new URL(request.url);
  const queryObj: Record<string, string> = {};

  searchParams.forEach((val, key) => {
    queryObj[key] = val;
  });

  const sanitized = stripNullBytes(queryObj);
  const result = schema.safeParse(sanitized);

  if (!result.success) {
    return {
      success: false,
      errorResponse: apiError("Invalid query parameters", {
        status: BAD_REQUEST,
        errors: formatZodErrors(result.error),
      }),
    };
  }

  return { success: true, data: result.data };
}

export function validatePathParams<T>(
  params: unknown,
  schema: ZodSchema<T>
): { success: true; data: T } | { success: false; errorResponse: Response } {
  const sanitized = stripNullBytes(params);
  const result = schema.safeParse(sanitized);

  if (!result.success) {
    return {
      success: false,
      errorResponse: apiError("Invalid route path parameter", {
        status: BAD_REQUEST,
        errors: formatZodErrors(result.error),
      }),
    };
  }

  return { success: true, data: result.data };
}
