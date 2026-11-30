import { NOT_FOUND } from "@/constants/http";

/**
 * An error that maps directly to an HTTP response in withErrorHandling.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/**
 * Used both for "does not exist" and "exists but belongs to someone else",
 * so callers cannot probe which IDs exist.
 */
export class NotFoundError extends HttpError {
  constructor(message = "Resource not found") {
    super(NOT_FOUND, message);
    this.name = "NotFoundError";
  }
}
