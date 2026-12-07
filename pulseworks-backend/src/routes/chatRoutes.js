import { Router } from "express";
import { createChatController } from "../controllers/chatController.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody, validateObjectId, validateQuery } from "../middleware/validate.js";
import {
  chatQuerySchema,
  createMessageSchema,
  markReadSchema,
} from "../schemas/realtimeSchemas.js";

export function createChatRouter({
  MessageModel,
  UserModel,
  ActivityModel,
  jwtSecret,
  realtime,
} = {}) {
  const router = Router();
  const authenticate = createAuthMiddleware(UserModel, jwtSecret);
  const controller = createChatController({
    MessageModel,
    UserModel,
    ActivityModel,
    realtime,
  });

  router.use(authenticate, requireRole(["admin", "member"]));

  router.get("/messages", validateQuery(chatQuerySchema), controller.listMessages);
  router.post("/messages", validateBody(createMessageSchema), controller.createMessage);
  router.post("/read", validateBody(markReadSchema), controller.markRead);
  router.delete("/messages/:id", validateObjectId("id"), controller.deleteMessage);
  router.get("/members", controller.listMembers);

  return router;
}
