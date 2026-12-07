import { Router } from "express";
import { createUserController } from "../controllers/userController.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody, validateObjectId, validateQuery } from "../middleware/validate.js";
import { createUserSchema, updateUserSchema, userQuerySchema } from "../schemas/userSchemas.js";

export function createUserRouter({ UserModel, ActivityModel, jwtSecret, realtime } = {}) {
  const router = Router();
  const authenticate = createAuthMiddleware(UserModel, jwtSecret);
  const controller = createUserController(UserModel, { ActivityModel, realtime });

  // User management & RBAC administration is restricted to Admins
  router.use(authenticate, requireRole(["admin"]));

  router.get("/", validateQuery(userQuerySchema), controller.listUsers);
  router.get("/:id", validateObjectId("id"), controller.getUserById);

  router.post("/", validateBody(createUserSchema), controller.createUser);
  router.put("/:id", validateObjectId("id"), validateBody(createUserSchema), controller.updateUser);
  router.patch("/:id", validateObjectId("id"), validateBody(updateUserSchema), controller.updateUser);
  router.delete("/:id", validateObjectId("id"), controller.deleteUser);

  return router;
}
