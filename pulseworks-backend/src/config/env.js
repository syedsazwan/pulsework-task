import dotenv from "dotenv";

dotenv.config();

function parseCorsOrigins(raw) {
  if (!raw || typeof raw !== "string") {
    return ["http://localhost:5173", "http://localhost:5174", "http://localhost:3000"];
  }
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

const port = Number(process.env.PORT ?? 4000);
const isProduction = process.env.NODE_ENV === "production";
const jwtSecret = process.env.JWT_SECRET || (isProduction ? "" : "pulseworks-dev-jwt-secret-change-me");

const rawOpenAiKey = (process.env.OPENAI_API_KEY || "").trim();
const openaiApiKey = /^<.*>$/.test(rawOpenAiKey) ? "" : rawOpenAiKey;

export const env = {
  port: Number.isFinite(port) && port > 0 ? port : 4000,
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction,
  mongodbUri: process.env.MONGODB_URI || process.env.MONGO_URL || "mongodb://127.0.0.1:27017/pulseworks",
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  jwtCookieName: process.env.JWT_COOKIE_NAME || "pulseworks_token",
  cookieMaxAgeMs: Number(process.env.COOKIE_MAX_AGE_MS || 7 * 24 * 60 * 60 * 1000),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    apiKey:    process.env.CLOUDINARY_API_KEY    || "",
    apiSecret: process.env.CLOUDINARY_API_SECRET || "",
  },
  openaiApiKey,
  openaiModel: (process.env.OPENAI_MODEL || "gpt-4o-mini").trim(),
  aiRateLimit: {
    windowMs: Number(process.env.AI_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
    max:      Number(process.env.AI_RATE_LIMIT_MAX       || 20),
  },
};
