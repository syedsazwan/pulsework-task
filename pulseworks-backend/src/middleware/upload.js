import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import cloudinary from "../config/cloudinary.js";
import { AppError } from "../utils/AppError.js";

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder:          "pulseworks/attachments",
    allowed_formats: ["jpg", "jpeg", "png", "webp", "gif"],
    transformation: [{ quality: "auto", fetch_format: "auto" }],
  },
});

function fileFilter(_req, file, cb) {
  if (ALLOWED_MIME.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new AppError("Only JPEG, PNG, WebP and GIF images are allowed", 400, "INVALID_FILE_TYPE"));
  }
}

export const uploadSingle = multer({
  storage,
  limits: { fileSize: MAX_BYTES },
  fileFilter,
}).single("attachment");

/**
 * Express middleware wrapper that converts multer errors into AppErrors
 * so the global error handler formats them consistently.
 */
export function handleUpload(req, res, next) {
  uploadSingle(req, res, (err) => {
    if (!err) return next();

    if (err.code === "LIMIT_FILE_SIZE") {
      return next(new AppError("File exceeds the 5 MB size limit", 400, "FILE_TOO_LARGE"));
    }
    if (err instanceof AppError) return next(err);
    return next(new AppError(err.message || "File upload failed", 400, "UPLOAD_ERROR"));
  });
}
