import { env } from "../config/env.js";
import { USER_ROLES } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

/**
 * Role-based access control middleware.
 * Checks `req.user?.role` or `x-user-role` header when present (or always when ENFORCE_RBAC=true).
 */
export function requireRole(allowedRoles = ["admin", "editor"]) {
  return (req, _res, next) => {
    const headerRole = req.headers["x-user-role"];
    const role = req.user?.role ?? (typeof headerRole === "string" ? headerRole.trim().toLowerCase() : undefined);

    if (!role) {
      if (env.enforceRbac) {
        return next(new AppError("User role header or authenticated user is required", 401, "UNAUTHORIZED"));
      }
      return next();
    }

    if (!USER_ROLES.includes(role)) {
      return next(new AppError(`Unknown role '${role}'`, 403, "FORBIDDEN"));
    }

    if (!allowedRoles.includes(role)) {
      return next(
        new AppError(`Role '${role}' does not have permission to perform this action`, 403, "FORBIDDEN")
      );
    }

    return next();
  };
}
