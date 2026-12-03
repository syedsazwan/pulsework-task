import { USER_ROLES } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

/**
 * Admin vs. Member Role-Based Access Control middleware.
 * Must run after `authenticate` so `req.user` comes solely from the verified HttpOnly JWT.
 */
export function requireRole(allowedRoles = ["admin"]) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return (req, _res, next) => {
    const role = req.user?.role;

    if (!role) {
      return next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
    }

    if (!USER_ROLES.includes(role)) {
      return next(new AppError(`Unknown role '${role}'`, 403, "FORBIDDEN"));
    }

    if (!roles.includes(role)) {
      return next(
        new AppError(`Role '${role}' does not have permission to perform this action`, 403, "FORBIDDEN")
      );
    }

    return next();
  };
}
