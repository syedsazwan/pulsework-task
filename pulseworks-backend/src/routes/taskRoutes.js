import { Router } from "express";
import { createTaskController } from "../controllers/taskController.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody, validateObjectId, validateQuery } from "../middleware/validate.js";
import { createTaskSchema, taskQuerySchema, updateTaskSchema } from "../schemas/taskSchemas.js";

export function createTaskRouter({ TaskModel, UserModel, ActivityModel, jwtSecret, realtime } = {}) {
  const router = Router();
  const authenticate = createAuthMiddleware(UserModel, jwtSecret);
  const controller = createTaskController(TaskModel, UserModel, { ActivityModel, realtime });

  router.use(authenticate);

  router.get("/", requireRole(["admin", "member"]), validateQuery(taskQuerySchema), controller.listTasks);
  router.get("/:id", requireRole(["admin", "member"]), validateObjectId("id"), controller.getTaskById);

  router.post(
    "/",
    requireRole(["admin", "member"]),
    validateBody(createTaskSchema),
    controller.createTask
  );

  router.put(
    "/:id",
    requireRole(["admin", "member"]),
    validateObjectId("id"),
    validateBody(createTaskSchema),
    controller.updateTask
  );

  router.patch(
    "/:id",
    requireRole(["admin", "member"]),
    validateObjectId("id"),
    validateBody(updateTaskSchema),
    controller.updateTask
  );

  // Admin-only destructive task operations
  router.delete(
    "/:id",
    requireRole(["admin"]),
    validateObjectId("id"),
    controller.deleteTask
  );

  router.delete("/", requireRole(["admin"]), controller.clearAllTasks);

  return router;
}
