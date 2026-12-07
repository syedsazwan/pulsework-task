import { Router } from "express";
import { createAuthController } from "../controllers/authController.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { loginSchema, registerSchema, updateMeSchema } from "../schemas/authSchemas.js";

export function createAuthRouter({ UserModel, ActivityModel, jwtSecret, realtime } = {}) {
  const router = Router();
  const authenticate = createAuthMiddleware(UserModel, jwtSecret);
  const controller = createAuthController(UserModel, jwtSecret, { ActivityModel, realtime });

  router.post("/register", validateBody(registerSchema), controller.register);
  router.post("/login", validateBody(loginSchema), controller.login);
  router.post("/logout", controller.logout);

  router.get("/me", authenticate, controller.me);
  router.patch("/me", authenticate, validateBody(updateMeSchema), controller.updateMe);

  return router;
}
