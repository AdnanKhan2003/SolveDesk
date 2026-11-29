import { NextRequest } from "next/server";
import { apiError } from "@/lib/api-response";
import { withErrorHandling } from "@/lib/with-error-handling";
import { NOT_FOUND } from "@/constants/http-status";

function handleNotFound(request: NextRequest) {
  const pathname = new URL(request.url).pathname;
  return apiError(`Endpoint ${pathname} does not exist on this server`, {
    status: NOT_FOUND,
    errors: [{ field: "route", message: "Resource route not found" }],
  });
}

export const GET = withErrorHandling<{ catchall: string[] }>(
  async (request: NextRequest) => {
    return handleNotFound(request);
  }
);

export const POST = withErrorHandling<{ catchall: string[] }>(
  async (request: NextRequest) => {
    return handleNotFound(request);
  }
);

export const PUT = withErrorHandling<{ catchall: string[] }>(
  async (request: NextRequest) => {
    return handleNotFound(request);
  }
);

export const PATCH = withErrorHandling<{ catchall: string[] }>(
  async (request: NextRequest) => {
    return handleNotFound(request);
  }
);

export const DELETE = withErrorHandling<{ catchall: string[] }>(
  async (request: NextRequest) => {
    return handleNotFound(request);
  }
);
