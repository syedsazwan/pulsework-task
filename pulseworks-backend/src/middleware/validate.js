import mongoose from "mongoose";
import { AppError } from "../utils/AppError.js";

/**
 * Validate req.body against a Zod schema and strip unallowed properties.
 */
export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(result.error);
    }
    req.body = result.data;
    return next();
  };
}

/**
 * Validate req.query against a Zod schema and store parsed query on req.validatedQuery.
 */
export function validateQuery(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(result.error);
    }
    req.validatedQuery = result.data;
    return next();
  };
}

/**
 * Validate that a route parameter is a valid MongoDB ObjectId.
 */
export function validateObjectId(paramName = "id") {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(value)) {
      return next(new AppError(`Invalid ${paramName} identifier`, 400, "INVALID_ID"));
    }
    return next();
  };
}
