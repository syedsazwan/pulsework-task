import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "./AppError.js";

function resolveSecret(secret = env.jwtSecret) {
  if (!secret) {
    throw new AppError("JWT secret is not configured on the server", 500, "AUTH_CONFIG_ERROR");
  }
  return secret;
}

/**
 * Sign a short/medium-lived JWT containing the user's subject ID and role.
 */
export function signAuthToken(user, secret = env.jwtSecret) {
  const userId = user?.id ?? user?._id?.toString();
  if (!userId) {
    throw new AppError("Cannot sign token without user identifier", 500, "AUTH_CONFIG_ERROR");
  }
  return jwt.sign(
    { sub: String(userId), role: user.role },
    resolveSecret(secret),
    { expiresIn: env.jwtExpiresIn }
  );
}

/**
 * Verify a JWT string and return its decoded payload.
 */
export function verifyAuthToken(token, secret = env.jwtSecret) {
  return jwt.verify(token, resolveSecret(secret));
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProduction,
    // Cross-origin Vercel frontend <-> Render backend requires SameSite=None over HTTPS in production
    sameSite: env.isProduction ? "none" : "lax",
    maxAge: env.cookieMaxAgeMs,
    path: "/",
  };
}

export function setAuthCookie(res, token) {
  res.cookie(env.jwtCookieName, token, getAuthCookieOptions());
}

export function clearAuthCookie(res) {
  const { maxAge: _unused, ...clearOpts } = getAuthCookieOptions();
  res.clearCookie(env.jwtCookieName, clearOpts);
}
