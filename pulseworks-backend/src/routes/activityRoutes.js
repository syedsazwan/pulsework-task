import { Router } from "express";
import { createActivityController } from "../controllers/activityController.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { activityQuerySchema, markReadSchema } from "../schemas/realtimeSchemas.js";

export function createActivityRouter({ ActivityModel, UserModel, jwtSecret, realtime } = {}) {
  const router = Router();
  const authenticate = createAuthMiddleware(UserModel, jwtSecret);
  const controller = createActivityController(ActivityModel, realtime);

  router.use(authenticate);

  router.get("/", requireRole(["admin", "member"]), validateQuery(activityQuerySchema), controller.listActivities);
  router.post("/read", requireRole(["admin", "member"]), validateBody(markReadSchema), controller.markRead);
  router.delete("/", requireRole(["admin"]), controller.clearActivities);

  return router;
}
