import cookieParser from "cookie-parser";
import express from "express";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { globalErrorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import {
  createCorsMiddleware,
  createHelmetMiddleware,
  sanitizeRequest,
} from "./middleware/security.js";
import { createActivityRouter } from "./routes/activityRoutes.js";
import { createAiRouter } from "./routes/aiRoutes.js";
import { createAuthRouter } from "./routes/authRoutes.js";
import { createChatRouter } from "./routes/chatRoutes.js";
import { createTaskRouter } from "./routes/taskRoutes.js";
import { createUploadRouter } from "./routes/uploadRoutes.js";
import { createUserRouter } from "./routes/userRoutes.js";
import { createRealtimeBus } from "./services/realtimeBus.js";

const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

export function createApp({
  corsOrigins = env.corsOrigins,
  jwtSecret = env.jwtSecret,
  TaskModel,
  UserModel,
  ActivityModel,
  MessageModel,
  realtime = createRealtimeBus(),
} = {}) {
  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.locals.realtime = realtime;

  // 1. Security headers via Helmet.js
  app.use(
    createHelmetMiddleware({
      extraImgSrc: ["https://res.cloudinary.com"],
    })
  );

  // 2. Strict CORS restriction (credentials enabled for HttpOnly JWT cookies)
  app.use(createCorsMiddleware(corsOrigins));

  // 3. Bounded JSON body parser & HttpOnly cookie parser
  app.use(express.json({ limit: "16kb" }));
  app.use(cookieParser());

  // 4. Deep input sanitization (NoSQL operator stripping + XSS tag removal)
  app.use(sanitizeRequest);

  // 5. Health check route
  app.get("/api/health", (_req, res) => {
    const readyState = mongoose.connection.readyState;
    res.status(200).json({
      success: true,
      status: "ok",
      service: "pulseworks-backend",
      environment: env.nodeEnv,
      database: DB_STATES[readyState] ?? "unknown",
      timestamp: new Date().toISOString(),
    });
  });

  // 6. Auth & Protected Sanitized CRUD + Realtime API routes
  app.use("/api/auth",     createAuthRouter({ UserModel, ActivityModel, jwtSecret, realtime }));
  app.use("/api/tasks",    createTaskRouter({ TaskModel, UserModel, ActivityModel, jwtSecret, realtime }));
  app.use("/api/users",    createUserRouter({ UserModel, ActivityModel, jwtSecret, realtime }));
  app.use("/api/activity", createActivityRouter({ ActivityModel, UserModel, jwtSecret, realtime }));
  app.use("/api/chat",     createChatRouter({ MessageModel, UserModel, ActivityModel, jwtSecret, realtime }));
  app.use("/api/upload",   createUploadRouter({ UserModel, jwtSecret }));
  app.use("/api/ai",       createAiRouter({ UserModel, jwtSecret }));

  // 7. 404 & Global error middleware
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
