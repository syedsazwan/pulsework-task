import dotenv from "dotenv";
dotenv.config();

import { env } from "./config/env.js";
import { createApp } from "./app.js";
import connectDB from "./config/db.js";

const startServer = async () => {
  try {
    // MongoDB connection
    await connectDB();

    // Create Express application
    const app = createApp();

    // Start server
    const PORT = env.port || 4000;

    app.listen(PORT, () => {
      console.log(
        `[pulseworks-backend] Listening on http://localhost:${PORT}`
      );
    });

  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();