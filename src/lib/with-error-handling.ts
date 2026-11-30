import { isAPIError as isBetterAuthError } from "better-auth/api";
import { type NextRequest } from "next/server";
import { ZodError } from "zod";

import {
  BAD_REQUEST,
  CONFLICT,
  INTERNAL_SERVER_ERROR,
  UNPROCESSABLE_CONTENT,
} from "@/constants/http";
import { apiError, formatZodErrors } from "@/lib/api-response";
import { HttpError } from "@/lib/errors";
import logger from "@/lib/logger";

type RouteContext<T = Record<string, string | string[]>> = {
  params: Promise<T>;
};

type RouteHandler<T = Record<string, string | string[]>> = (
  req: NextRequest,
  context: RouteContext<T>
) => Promise<Response> | Response;

type PgError = Error & {
  code: string;
  constraint_name?: string;
  table_name?: string;
  column_name?: string;
};

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";
// Postgres 18 reports a blocked ON DELETE RESTRICT under its own code rather than 23503.
const RESTRICT_VIOLATION = "23001";
const CHECK_VIOLATION = "23514";

const UNIQUE_VIOLATION_MESSAGES: Record<string, string> = {
  user_email_unique: "An account with this email address already exists.",
  session_token_unique: "Active session token conflict. Please sign in again.",
  papers_title_user_id_uq: "You already have a question paper with this title.",
};

const FOREIGN_KEY_MESSAGES: Record<string, string> = {
  papers_user_id_user_id_fk: "User account associated with this paper could not be found.",
  questions_paper_id_papers_id_fk: "The target question paper does not exist or has been removed.",
  notes_question_id_questions_id_fk: "The target question does not exist or has been removed.",
  notes_paper_id_papers_id_fk: "The associated question paper could not be found.",
  formulas_paper_id_papers_id_fk: "The associated question paper could not be found.",
  formulas_question_id_questions_id_fk: "The target question does not exist or has been removed.",
};

function foreignKeyMessage(pgError: PgError, constraint: string): string {
  const known = FOREIGN_KEY_MESSAGES[constraint];
  if (known) return known;

  const pointsAtMissing =
    pgError.code === FOREIGN_KEY_VIOLATION &&
    pgError.message.startsWith("insert or update on table");

  return pointsAtMissing
    ? "One of the linked records is no longer valid. Refresh the page and try again."
    : "This record is still in use elsewhere and cannot be removed.";
}

/**
 * Drizzle wraps every failed query in a DrizzleQueryError whose own message is the
 * SQL, with the driver's error as its cause, so the Postgres code sits one or more
 * causes down rather than on the error itself.
 */
function pgErrorOf(error: unknown): PgError | null {
  let current: unknown = error;
  for (
    let depth = 0;
    depth < 5 && typeof current === "object" && current !== null;
    depth++
  ) {
    if (
      current instanceof Error &&
      "code" in current &&
      typeof current.code === "string"
    ) {
      return current as PgError;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

function loggableError(error: unknown): Record<string, unknown> {
  const pgError = pgErrorOf(error);
  const isQueryError =
    typeof error === "object" && error !== null && "query" in error;

  const frames =
    error instanceof Error
      ? (error.stack ?? "")
          .split("\n")
          .filter((line) => line.trimStart().startsWith("at "))
      : [];

  return {
    type: error instanceof Error ? error.name : "Error",
    message:
      pgError?.message ??
      (error instanceof Error ? error.message : "Database query failed."),
    code: pgError?.code,
    table: pgError?.table_name,
    column: pgError?.column_name,
    constraint: pgError?.constraint_name,
    isQueryError,
    stack: frames.slice(0, 5).join("\n"),
  };
}

/**
 * Higher-order function that wraps a Next.js App Router route handler in centralized
 * error handling. Catches Zod validation errors, Better Auth errors, PostgreSQL/Drizzle
 * constraint violations, and general runtime exceptions.
 */
export function withErrorHandling<T = Record<string, string | string[]>>(
  handler: RouteHandler<T>
) {
  return async (
    req: NextRequest,
    context: RouteContext<T>
  ): Promise<Response> => {
    try {
      return await handler(req, context);
    } catch (error) {
      // 0. Errors that already carry an HTTP status (e.g. NotFoundError from access checks)
      if (error instanceof HttpError) {
        return apiError(error.message, { status: error.status });
      }

      // 1. Zod schema validation errors
      if (error instanceof ZodError) {
        return apiError("Validation failed", {
          status: BAD_REQUEST,
          errors: formatZodErrors(error),
        });
      }

      // 2. Better Auth API errors
      if (isBetterAuthError(error)) {
        const authStatus =
          "statusCode" in error && typeof error.statusCode === "number"
            ? error.statusCode
            : "status" in error && typeof error.status === "number"
            ? error.status
            : BAD_REQUEST;
        return apiError(error.message, {
          status: authStatus,
        });
      }

      // 3. PostgreSQL / Drizzle constraint violations
      const pgError = pgErrorOf(error);
      const code = pgError?.code ?? null;
      const constraint = pgError?.constraint_name ?? "";

      if (
        pgError &&
        (code === UNIQUE_VIOLATION ||
          code === FOREIGN_KEY_VIOLATION ||
          code === RESTRICT_VIOLATION)
      ) {
        logger.warn(
          { code, constraint, method: req.method, path: req.nextUrl.pathname },
          "Database constraint violated"
        );

        const message =
          code === UNIQUE_VIOLATION
            ? UNIQUE_VIOLATION_MESSAGES[constraint] ??
              "A record with these details already exists."
            : foreignKeyMessage(pgError, constraint);

        return apiError(message, { status: CONFLICT });
      }

      if (code === CHECK_VIOLATION) {
        logger.warn(
          { code, constraint, method: req.method, path: req.nextUrl.pathname },
          "Check constraint violated"
        );

        return apiError(
          "One of the values provided is invalid according to database constraints.",
          { status: UNPROCESSABLE_CONTENT }
        );
      }

      // 4. Uncaught general exceptions
      logger.error(
        {
          err: loggableError(error),
          method: req.method,
          path: req.nextUrl.pathname,
        },
        "Unhandled API route error"
      );

      return apiError("An unexpected error occurred. Please try again.", {
        status: INTERNAL_SERVER_ERROR,
      });
    }
  };
}

export type { RouteContext, RouteHandler };
