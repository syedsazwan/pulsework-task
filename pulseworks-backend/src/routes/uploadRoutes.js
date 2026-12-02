import { Router } from "express";
import { uploadAttachment } from "../controllers/uploadController.js";
import { handleUpload } from "../middleware/upload.js";

const router = Router();

// POST /api/upload/attachment
router.post("/attachment", handleUpload, uploadAttachment);

export default router;
