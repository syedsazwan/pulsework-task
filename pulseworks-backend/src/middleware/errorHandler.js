import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

/**
 * Catch-all 404 handler for unmatched routes.
 */
export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, "NOT_FOUND"));
}

function formatZodIssues(zodError) {
  return zodError.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  }));
}

function formatMongooseValidation(err) {
  return Object.values(err.errors || {}).map((item) => ({
    field: item.path,
    message: item.message,
  }));
}

/**
 * Global Express error-handling middleware.
 * Normalizes operational, validation, Mongoose, CORS, JSON syntax, and unexpected errors.
 */
export function globalErrorHandler(err, _req, res, _next) {
  let statusCode = 500;
  let code = "INTERNAL_SERVER_ERROR";
  let message = "An unexpected internal server error occurred";
  let details;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Request validation failed";
    details = formatZodIssues(err);
  } else if (err?.name === "ValidationError") {
    statusCode = 400;
    code = "MONGOOSE_VALIDATION_ERROR";
    message = "Schema validation failed";
    details = formatMongooseValidation(err);
  } else if (err?.name === "CastError") {
    statusCode = 400;
    code = "INVALID_ID";
    message = `Invalid value for ${err.path || "identifier"}`;
  } else if (err?.code === 11000) {
    statusCode = 409;
    code = "DUPLICATE_KEY";
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabel = duplicateFields.length ? duplicateFields.join(", ") : "field";
    message = `A record with that ${fieldLabel} already exists`;
  } else if (err?.name === "TokenExpiredError") {
    statusCode = 401;
    code = "TOKEN_EXPIRED";
    message = "Session has expired. Please sign in again.";
  } else if (err?.name === "JsonWebTokenError" || err?.name === "NotBeforeError") {
    statusCode = 401;
    code = "INVALID_TOKEN";
    message = "Invalid authentication token";
  } else if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400)) {
    statusCode = 400;
    code = "INVALID_JSON";
    message = "Malformed JSON request payload";
  } else if (err?.type === "entity.too.large") {
    statusCode = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "Request payload exceeds the maximum allowed size";
  } else if (!env.isProduction && err?.message) {
    message = err.message;
  }

  const responseBody = {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(!env.isProduction && statusCode >= 500 && err?.stack ? { stack: err.stack } : {}),
    },
  };

  res.status(statusCode).json(responseBody);
}
