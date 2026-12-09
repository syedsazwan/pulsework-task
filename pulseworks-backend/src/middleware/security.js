import cors from "cors";
import helmet from "helmet";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { sanitizeValue } from "../utils/sanitize.js";

/**
 * Helmet.js security headers middleware.
 */
export function createHelmetMiddleware({ extraImgSrc = [] } = {}) {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc:     ["'self'"],
        baseUri:        ["'self'"],
        fontSrc:        ["'self'", "https:", "data:"],
        formAction:     ["'self'"],
        frameAncestors: ["'none'"],
        imgSrc:         ["'self'", "data:", ...extraImgSrc],
        objectSrc:      ["'none'"],
        scriptSrc:      ["'self'"],
        styleSrc:       ["'self'", "https:", "'unsafe-inline'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    frameguard: { action: "deny" },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
    },
    referrerPolicy: { policy: "no-referrer" },
  });
}

/**
 * Strict CORS middleware restricting browser origins to the configured allowlist.
 */
export function createCorsMiddleware(allowedOrigins = env.corsOrigins) {
  const allowSet = new Set(allowedOrigins);

  return cors({
    origin(origin, callback) {
      // Allow non-browser requests (e.g., curl, health checks, same-origin tools) with no Origin header
      if (!origin) {
        return callback(null, true);
      }

      if (allowSet.has(origin)) {
        return callback(null, true);
      }

      return callback(
        new AppError(`Origin '${origin}' is not allowed by CORS policy`, 403, "CORS_FORBIDDEN")
      );
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-API-Key", "X-User-Role"],
    exposedHeaders: ["X-Request-Id"],
    maxAge: 600,
    optionsSuccessStatus: 204,
  });
}

/**
 * Express middleware that recursively sanitizes body, query, and route params.
 */
export function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeValue(req.body);
  }

  if (req.params && typeof req.params === "object") {
    for (const [key, val] of Object.entries(req.params)) {
      req.params[key] = sanitizeValue(val);
    }
  }

  if (req.query && typeof req.query === "object") {
    const cleanQuery = sanitizeValue({ ...req.query });
    for (const key of Object.keys(req.query)) {
      delete req.query[key];
    }
    Object.assign(req.query, cleanQuery);
  }

  next();
}
