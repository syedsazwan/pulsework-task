import { Router } from "express";
import { createTaskController } from "../controllers/taskController.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody, validateObjectId, validateQuery } from "../middleware/validate.js";
import { createTaskSchema, taskQuerySchema, updateTaskSchema } from "../schemas/taskSchemas.js";

export function createTaskRouter({ TaskModel, UserModel } = {}) {
  const router = Router();
  const controller = createTaskController(TaskModel, UserModel);

  router.get("/", validateQuery(taskQuerySchema), controller.listTasks);
  router.get("/:id", validateObjectId("id"), controller.getTaskById);

  router.post(
    "/",
    requireRole(["admin", "editor"]),
    validateBody(createTaskSchema),
    controller.createTask
  );

  router.put(
    "/:id",
    requireRole(["admin", "editor"]),
    validateObjectId("id"),
    validateBody(createTaskSchema),
    controller.updateTask
  );

  router.patch(
    "/:id",
    requireRole(["admin", "editor"]),
    validateObjectId("id"),
    validateBody(updateTaskSchema),
    controller.updateTask
  );

  router.delete(
    "/:id",
    requireRole(["admin", "editor"]),
    validateObjectId("id"),
    controller.deleteTask
  );

  router.delete("/", requireRole(["admin"]), controller.clearAllTasks);

  return router;
}
