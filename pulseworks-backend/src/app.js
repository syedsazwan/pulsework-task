import express from "express";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { globalErrorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import {
  createCorsMiddleware,
  createHelmetMiddleware,
  sanitizeRequest,
} from "./middleware/security.js";
import { createTaskRouter } from "./routes/taskRoutes.js";
import { createUserRouter } from "./routes/userRoutes.js";
import uploadRouter from "./routes/uploadRoutes.js";

const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

export function createApp({
  corsOrigins = env.corsOrigins,
  TaskModel,
  UserModel,
} = {}) {
  const app = express();

  app.disable("x-powered-by");

  // 1. Security headers via Helmet.js
  app.use(createHelmetMiddleware({
    extraImgSrc: ["https://res.cloudinary.com"],
  }));

  // 2. Strict CORS restriction
  app.use(createCorsMiddleware(corsOrigins));

  // 3. Bounded JSON body parser
  app.use(express.json({ limit: "16kb" }));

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

  // 6. Sanitized CRUD API routes
  app.use("/api/tasks", createTaskRouter({ TaskModel, UserModel }));
  app.use("/api/users", createUserRouter({ UserModel }));
  app.use("/api/upload", uploadRouter);

  // 7. 404 & Global error middleware
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
