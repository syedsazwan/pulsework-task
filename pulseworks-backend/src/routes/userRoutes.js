import { Router } from "express";
import { createUserController } from "../controllers/userController.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody, validateObjectId, validateQuery } from "../middleware/validate.js";
import { createUserSchema, updateUserSchema, userQuerySchema } from "../schemas/userSchemas.js";

export function createUserRouter({ UserModel } = {}) {
  const router = Router();
  const controller = createUserController(UserModel);

  router.get("/", validateQuery(userQuerySchema), controller.listUsers);
  router.get("/:id", validateObjectId("id"), controller.getUserById);

  router.post(
    "/",
    requireRole(["admin", "editor"]),
    validateBody(createUserSchema),
    controller.createUser
  );

  router.put(
    "/:id",
    requireRole(["admin", "editor"]),
    validateObjectId("id"),
    validateBody(createUserSchema),
    controller.updateUser
  );

  router.patch(
    "/:id",
    requireRole(["admin", "editor"]),
    validateObjectId("id"),
    validateBody(updateUserSchema),
    controller.updateUser
  );

  router.delete(
    "/:id",
    requireRole(["admin"]),
    validateObjectId("id"),
    controller.deleteUser
  );

  return router;
}
