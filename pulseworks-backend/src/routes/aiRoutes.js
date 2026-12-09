import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import { env } from "../config/env.js";
import { createAiController } from "../controllers/aiController.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody } from "../middleware/validate.js";
import { chatSchema, summarizeTaskSchema } from "../schemas/aiSchemas.js";

const aiLimiter = rateLimit({
  windowMs: env.aiRateLimit.windowMs,
  max:      env.aiRateLimit.max,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ??
    req.socket?.remoteAddress ??
    "unknown",
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: `Too many AI requests. You may make ${env.aiRateLimit.max} requests per ${Math.round(env.aiRateLimit.windowMs / 60000)} minutes.`,
      },
    });
  },
});

export function createAiRouter({ UserModel, jwtSecret, openaiClient } = {}) {
  const router       = Router();
  const authenticate = createAuthMiddleware(UserModel, jwtSecret);
  const controller   = createAiController({ openaiClient });

  router.use(authenticate, requireRole(["admin", "member"]), aiLimiter);

  router.post("/summarize", validateBody(summarizeTaskSchema), controller.summarizeTask);
  router.post("/chat", validateBody(chatSchema), controller.chat);

  return router;
}
