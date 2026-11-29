import { NextRequest } from "next/server";
import { ZodSchema } from "zod";
import { apiError, formatZodErrors } from "@/lib/api-response";
import {
  BAD_REQUEST,
  PAYLOAD_TOO_LARGE,
  UNSUPPORTED_MEDIA_TYPE,
} from "@/constants/http-status";

const DEFAULT_MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 Megabytes

/**
 * Lightweight input sanitizer to strip dangerous script tags and null bytes.
 */
export function sanitizeInput<T>(value: T): T {
  if (typeof value === "string") {
    return value
      .replace(/\0/g, "") // remove null bytes
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "") // strip script tags
      .trim() as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeInput(item)) as unknown as T;
  }
  if (typeof value === "object" && value !== null) {
    const sanitizedObj: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      sanitizedObj[key] = sanitizeInput(val);
    }
    return sanitizedObj as unknown as T;
  }
  return value;
}

/**
 * Transport Validation: Checks Content-Type header and payload byte size.
 */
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

/**
 * Parses and strictly validates JSON body against a Zod schema.
 * Enforces Transport, Syntactic (JSON parse), Structural, and Sanitization layers.
 */
export async function validateJsonBody<T>(
  request: NextRequest,
  schema: ZodSchema<T>,
  maxBytes: number = DEFAULT_MAX_BODY_BYTES
): Promise<{ success: true; data: T } | { success: false; errorResponse: Response }> {
  // 1. Transport validation
  const transportError = validateTransport(request, maxBytes);
  if (transportError) {
    return { success: false, ...transportError };
  }

  // 2. Syntactic JSON Parsing validation
  let rawBodyText: string;
  try {
    rawBodyText = await request.text();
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

  // 3. Sanitization & 4. Schema Validation
  const sanitized = sanitizeInput(parsedJson);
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

/**
 * Validates Search / Query parameters from request URL against a Zod schema.
 */
export function validateQueryParams<T>(
  request: NextRequest,
  schema: ZodSchema<T>
): { success: true; data: T } | { success: false; errorResponse: Response } {
  const { searchParams } = new URL(request.url);
  const queryObj: Record<string, string> = {};

  searchParams.forEach((val, key) => {
    queryObj[key] = val;
  });

  const sanitized = sanitizeInput(queryObj);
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

/**
 * Validates Dynamic Route Path parameters (e.g. { id: string }) against a Zod schema.
 */
export function validatePathParams<T>(
  params: unknown,
  schema: ZodSchema<T>
): { success: true; data: T } | { success: false; errorResponse: Response } {
  const sanitized = sanitizeInput(params);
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
