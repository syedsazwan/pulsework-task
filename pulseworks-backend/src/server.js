import http from "node:http";
import dns from "node:dns";
import dotenv from "dotenv";

dotenv.config();

if (process.env.NODE_ENV !== "production") {
  dns.setServers(["8.8.8.8", "8.8.4.4"]);
}

import { env } from "./config/env.js";
import { createApp } from "./app.js";
import connectDB from "./config/db.js";
import { attachSocketServer } from "./socket/index.js";

const startServer = async () => {
  try {
    // MongoDB connection
    await connectDB();

    // Create Express application and attach authenticated Socket.io server
    const app = createApp();
    const httpServer = http.createServer(app);
    attachSocketServer(httpServer, {
      app,
      corsOrigins: env.corsOrigins,
      jwtSecret: env.jwtSecret,
    });

    // Start HTTP + WebSocket server
    const PORT = env.port || 4000;

    httpServer.listen(PORT, () => {
      console.log(
        `[pulseworks-backend] HTTP + Socket.io listening on http://localhost:${PORT}`
      );
      if (!env.openaiApiKey) {
        console.warn(
          "[pulseworks-backend] Warning: OPENAI_API_KEY is not configured — /api/ai/chat and /api/ai/summarize will return 503 AI_NOT_CONFIGURED."
        );
      }
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
