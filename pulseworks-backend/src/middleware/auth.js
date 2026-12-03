import { env } from "../config/env.js";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { verifyAuthToken } from "../utils/jwt.js";

/**
 * Verify the HttpOnly JWT cookie and attach the active user to `req.user`.
 */
export function createAuthMiddleware(UserModel = User, jwtSecret = env.jwtSecret) {
  return asyncHandler(async (req, _res, next) => {
    const token = req.cookies?.[env.jwtCookieName];
    if (!token || typeof token !== "string") {
      throw new AppError("Authentication required", 401, "UNAUTHORIZED");
    }

    const decoded = verifyAuthToken(token, jwtSecret);
    if (!decoded?.sub) {
      throw new AppError("Invalid authentication token", 401, "INVALID_TOKEN");
    }

    const user = await UserModel.findById(decoded.sub);
    if (!user) {
      throw new AppError("Account no longer exists", 401, "UNAUTHORIZED");
    }

    if (user.isActive === false) {
      throw new AppError("Account has been deactivated", 403, "ACCOUNT_DISABLED");
    }

    req.user = user;
    next();
  });
}
