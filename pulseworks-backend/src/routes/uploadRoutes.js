import { Router } from "express";
import { uploadAttachment } from "../controllers/uploadController.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { handleUpload } from "../middleware/upload.js";

export function createUploadRouter({ UserModel, jwtSecret } = {}) {
  const router = Router();
  const authenticate = createAuthMiddleware(UserModel, jwtSecret);

  // POST /api/upload/attachment
  router.post(
    "/attachment",
    authenticate,
    requireRole(["admin", "member"]),
    handleUpload,
    uploadAttachment
  );

  return router;
}

export default createUploadRouter();
