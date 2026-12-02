import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";

/**
 * POST /api/upload/attachment
 * Expects multipart/form-data with field name "attachment".
 * Returns the Cloudinary secure HTTPS URL and public_id.
 */
export const uploadAttachment = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError("No file received — include an image in the 'attachment' field", 400, "NO_FILE");
  }

  const { path: secureUrl, filename: publicId } = req.file;

  res.status(200).json({
    success:  true,
    url:      secureUrl,
    publicId,
  });
});
