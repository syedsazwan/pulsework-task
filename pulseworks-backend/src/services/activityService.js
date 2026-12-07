import mongoose from "mongoose";
import ActivityEvent from "../models/ActivityEvent.js";

export function toActorSummary(user) {
  if (!user) {
    return {
      userId: null,
      name: "System",
      email: "",
      role: "system",
    };
  }

  return {
    userId: String(user.id ?? user._id ?? ""),
    name: user.name || "Unknown User",
    email: user.email || "",
    role: user.role || "member",
  };
}

function canPersistModel(Model, DefaultModel) {
  if (!Model) return false;
  if (Model !== DefaultModel) return true;
  return mongoose.connection.readyState === 1;
}

/**
 * Persist an ActivityEvent (when DB or custom test adapter is available)
 * and broadcast `activity:new` + `notification:new` over Socket.io.
 */
export async function recordActivity({
  ActivityModel = ActivityEvent,
  realtime,
  type,
  category = "task",
  title,
  description,
  actor,
  target,
  workspaceName = "PulseWorks AI",
  notificationSeverity = "info",
  emitNotification = true,
  targetUserIds = null,
}) {
  const actorSummary = actor?.name ? actor : toActorSummary(actor);
  const readBy = actorSummary.userId ? [actorSummary.userId] : [];

  const docPayload = {
    type,
    category,
    title,
    description,
    actor: actorSummary,
    target: target ?? { kind: "workspace", id: null, label: "" },
    workspaceName,
    readBy,
  };

  let saved;
  if (canPersistModel(ActivityModel, ActivityEvent)) {
    const created = await ActivityModel.create(docPayload);
    saved = typeof created?.toJSON === "function" ? created.toJSON() : created;
  } else {
    saved = {
      id: new mongoose.Types.ObjectId().toString(),
      ...docPayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  if (realtime) {
    realtime.emitToWorkspace("activity:new", saved);

    if (emitNotification) {
      const notification = {
        id: saved.id,
        type,
        category,
        severity: notificationSeverity,
        title,
        message: description,
        actor: actorSummary,
        target: saved.target,
        createdAt: saved.createdAt || new Date().toISOString(),
      };

      if (Array.isArray(targetUserIds) && targetUserIds.length > 0) {
        for (const uid of new Set(targetUserIds.map(String))) {
          realtime.emitToUser(uid, "notification:new", notification);
        }
      } else {
        realtime.emitToWorkspace("notification:new", notification);
      }
    }
  }

  return saved;
}
