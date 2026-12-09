import type { ErrorRequestHandler } from "express";

export class AppError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const type = error instanceof Error && "type" in error ? error.type : undefined;
  let response = new AppError(500, "INTERNAL_ERROR", "An unexpected error occurred.");
  if (error instanceof AppError) {
    response = error;
  } else if (type === "entity.parse.failed") {
    response = new AppError(400, "INVALID_JSON", "Send a valid JSON body.");
  } else if (type === "entity.too.large") {
    response = new AppError(413, "BODY_TOO_LARGE", "The request body is too large.");
  }

  res.status(response.status).json({ error: { code: response.code, message: response.message } });
};
