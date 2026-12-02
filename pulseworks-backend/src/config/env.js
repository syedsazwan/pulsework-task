import dotenv from "dotenv";

dotenv.config();

function parseCorsOrigins(raw) {
  if (!raw || typeof raw !== "string") {
    return ["http://localhost:5173", "http://localhost:3000"];
  }
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

const port = Number(process.env.PORT ?? 4000);

export const env = {
  port: Number.isFinite(port) && port > 0 ? port : 4000,
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  mongodbUri: process.env.MONGODB_URI || process.env.MONGO_URL || "mongodb://127.0.0.1:27017/pulseworks",
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  enforceRbac: process.env.ENFORCE_RBAC === "true",
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    apiKey:    process.env.CLOUDINARY_API_KEY    || "",
    apiSecret: process.env.CLOUDINARY_API_SECRET || "",
  },
};
