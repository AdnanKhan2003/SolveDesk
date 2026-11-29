import { z } from "zod";
import { OK, BAD_REQUEST, HttpStatusCode } from "@/constants/http-status";

export type FieldError = {
  field: string;
  message: string;
  link?: { label: string; href: string };
};

export type ApiBody<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors: FieldError[] | null;
};

// ============================================================
// Direct Web Standard HTTP Response Helpers (For REST Route Handlers)
// ============================================================

/**
 * Returns a typed, standard HTTP Response.json() with { success: true, message, data, errors: null }
 */
export function apiResponse<T>(
  data: T,
  options?: { message?: string; status?: HttpStatusCode | number }
): Response {
  const status = options?.status ?? OK;
  const message = options?.message ?? "Success";
  return Response.json(
    {
      success: true,
      message,
      data,
      errors: null,
    },
    { status }
  );
}

/**
 * Returns a typed, standard HTTP Response.json() with { success: false, message, data: null, errors }
 */
export function apiError(
  message: string,
  options?: { status?: HttpStatusCode | number; errors?: FieldError[] }
): Response {
  const status = options?.status ?? BAD_REQUEST;
  return Response.json(
    {
      success: false,
      message,
      data: null,
      errors: options?.errors ?? null,
    },
    { status }
  );
}

// Aliases for transition convenience
export const apiSuccess = apiResponse;
export const apiFail = apiError;

/**
 * Maps a ZodError to a clean array of FieldError items
 */
export function formatZodErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.join("."),
    message: issue.message,
  }));
}
