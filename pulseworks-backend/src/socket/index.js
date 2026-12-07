import { Server } from "socket.io";
import { env } from "../config/env.js";
import ActivityEvent from "../models/ActivityEvent.js";
import User from "../models/User.js";
import WorkspaceMessage from "../models/WorkspaceMessage.js";
import {
  createMessageSchema,
  deleteMessagePayloadSchema,
  typingPayloadSchema,
} from "../schemas/realtimeSchemas.js";
import { verifyAuthToken } from "../utils/jwt.js";
import { sanitizeValue } from "../utils/sanitize.js";
import { publishWorkspaceMessage, removeWorkspaceMessage } from "../services/chatService.js";

const WORKSPACE_ROOM = "workspace:main";

/**
 * Parse an HTTP Cookie header string into a key-value map.
 */
export function parseCookieHeader(cookieHeader = "") {
  const cookies = {};
  if (typeof cookieHeader !== "string" || !cookieHeader.trim()) {
    return cookies;
  }

  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }

  return cookies;
}

function toPublicPresenceUser(user) {
  return {
    id: String(user.id ?? user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title || "Member",
    workspaceName: user.workspaceName || "PulseWorks AI",
  };
}

function buildSocketAuthError(message, code) {
  const err = new Error(message);
  err.data = { code };
  return err;
}

/**
 * Attach an authenticated Socket.io server to the HTTP server and connect it to the realtime bus.
 */
export function attachSocketServer(
  httpServer,
  {
    app,
    corsOrigins = env.corsOrigins,
    jwtSecret = env.jwtSecret,
    UserModel = User,
    ActivityModel = ActivityEvent,
    MessageModel = WorkspaceMessage,
    realtime,
  } = {}
) {
  const resolvedRealtime = realtime ?? app?.locals?.realtime;
  const allowSet = new Set(corsOrigins);

  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowSet.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin '${origin}' is not allowed by CORS policy`), false);
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
    transports: ["websocket", "polling"],
  });

  if (resolvedRealtime && typeof resolvedRealtime.setIo === "function") {
    resolvedRealtime.setIo(io);
  }
  if (app) {
    app.set("io", io);
  }

  // Track active sockets per userId so multi-tab connections stay accurate
  const presenceMap = new Map();

  function getOnlineUsersList() {
    return Array.from(presenceMap.values()).map((entry) => ({
      ...entry.user,
      onlineSince: entry.onlineSince,
      connections: entry.socketIds.size,
    }));
  }

  function broadcastPresence() {
    io.to(WORKSPACE_ROOM).emit("presence:update", {
      onlineUsers: getOnlineUsersList(),
    });
  }

  // ── Socket Authentication Middleware (HttpOnly JWT cookie or handshake token) ──
  io.use(async (socket, next) => {
    try {
      const cookieHeader = socket.request?.headers?.cookie || socket.handshake?.headers?.cookie || "";
      const cookies = parseCookieHeader(cookieHeader);
      const bearerHeader = socket.handshake?.headers?.authorization || "";
      const bearerToken = bearerHeader.startsWith("Bearer ") ? bearerHeader.slice(7).trim() : "";
      const token =
        cookies[env.jwtCookieName] ||
        socket.handshake?.auth?.token ||
        bearerToken;

      if (!token || typeof token !== "string") {
        return next(buildSocketAuthError("Authentication required", "UNAUTHORIZED"));
      }

      const decoded = verifyAuthToken(token, jwtSecret);
      if (!decoded?.sub) {
        return next(buildSocketAuthError("Invalid authentication token", "INVALID_TOKEN"));
      }

      const user = await UserModel.findById(decoded.sub);
      if (!user) {
        return next(buildSocketAuthError("Account no longer exists", "UNAUTHORIZED"));
      }

      if (user.isActive === false) {
        return next(buildSocketAuthError("Account has been deactivated", "ACCOUNT_DISABLED"));
      }

      socket.data.user = toPublicPresenceUser(user);
      return next();
    } catch (err) {
      const code = err?.name === "TokenExpiredError" ? "TOKEN_EXPIRED" : "INVALID_TOKEN";
      return next(buildSocketAuthError("Invalid or expired authentication token", code));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;
    const userId = user.id;

    socket.join(WORKSPACE_ROOM);
    socket.join(`user:${userId}`);

    const existing = presenceMap.get(userId);
    if (existing) {
      existing.user = user;
      existing.socketIds.add(socket.id);
    } else {
      presenceMap.set(userId, {
        user,
        socketIds: new Set([socket.id]),
        onlineSince: new Date().toISOString(),
      });
    }

    socket.emit("connection:ready", {
      user,
      onlineUsers: getOnlineUsersList(),
      serverTime: new Date().toISOString(),
    });
    broadcastPresence();

    // ── Chat Message Send ───────────────────────────────────────────────
    socket.on("chat:send", async (rawPayload, ack) => {
      const respond = typeof ack === "function" ? ack : () => {};
      try {
        const sanitized = sanitizeValue(rawPayload ?? {});
        const parsed = createMessageSchema.safeParse(sanitized);
        if (!parsed.success) {
          return respond({
            ok: false,
            error: parsed.error.issues[0]?.message || "Invalid chat message",
          });
        }

        const message = await publishWorkspaceMessage({
          MessageModel,
          UserModel,
          ActivityModel,
          realtime: resolvedRealtime,
          user,
          payload: parsed.data,
        });

        return respond({ ok: true, data: message });
      } catch (err) {
        return respond({
          ok: false,
          error: err?.message || "Failed to send message",
        });
      }
    });

    // ── Typing Indicator ────────────────────────────────────────────────
    socket.on("chat:typing", (rawPayload) => {
      const sanitized = sanitizeValue(rawPayload ?? {});
      const parsed = typingPayloadSchema.safeParse(sanitized);
      if (!parsed.success) return;

      socket.to(WORKSPACE_ROOM).emit("chat:typing", {
        userId,
        name: user.name,
        channel: parsed.data.channel,
        isTyping: parsed.data.isTyping,
      });
    });

    // ── Delete Chat Message (Owner or Admin) ────────────────────────────
    socket.on("chat:delete", async (rawPayload, ack) => {
      const respond = typeof ack === "function" ? ack : () => {};
      try {
        const sanitized = sanitizeValue(rawPayload ?? {});
        const parsed = deleteMessagePayloadSchema.safeParse(sanitized);
        if (!parsed.success) {
          return respond({ ok: false, error: "Invalid message ID" });
        }

        const data = await removeWorkspaceMessage({
          MessageModel,
          realtime: resolvedRealtime,
          user,
          messageId: parsed.data.messageId,
        });

        return respond({ ok: true, data });
      } catch (err) {
        return respond({ ok: false, error: err?.message || "Failed to delete message" });
      }
    });

    // ── Disconnect Cleanup ──────────────────────────────────────────────
    socket.on("disconnect", () => {
      const entry = presenceMap.get(userId);
      if (!entry) return;
      entry.socketIds.delete(socket.id);
      if (entry.socketIds.size === 0) {
        presenceMap.delete(userId);
      }
      broadcastPresence();
    });
  });

  return io;
}
