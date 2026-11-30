import { NOT_FOUND } from "@/constants/http";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export class NotFoundError extends HttpError {
  constructor(message = "Resource not found") {
    super(NOT_FOUND, message);
    this.name = "NotFoundError";
  }
}
