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

export const apiSuccess = apiResponse;
export const apiFail = apiError;

export function formatZodErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.join("."),
    message: issue.message,
  }));
}
