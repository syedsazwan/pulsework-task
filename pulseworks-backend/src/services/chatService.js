import ActivityEvent from "../models/ActivityEvent.js";
import User from "../models/User.js";
import WorkspaceMessage from "../models/WorkspaceMessage.js";
import { AppError } from "../utils/AppError.js";
import { recordActivity, toActorSummary } from "./activityService.js";

/**
 * Extract @mentions from message content and match against active workspace users.
 */
export async function resolveMentions(UserModel, content, explicitMentions = []) {
  const matchedIds = new Set();
  const matchedLabels = new Set(explicitMentions);

  const atMatches = [...String(content).matchAll(/@([a-zA-Z0-9._-]+)/g)].map((m) =>
    m[1].toLowerCase()
  );

  if (atMatches.length === 0 && explicitMentions.length === 0) {
    return { mentionLabels: [], mentionedUserIds: [] };
  }

  try {
    const users = await UserModel.find({ isActive: true });
    for (const u of users) {
      const uid = String(u.id ?? u._id);
      const nameLower = String(u.name || "").toLowerCase();
      const firstToken = nameLower.split(/\s+/)[0] || "";
      const emailPrefix = String(u.email || "").split("@")[0]?.toLowerCase() || "";

      const isMentioned =
        explicitMentions.includes(uid) ||
        explicitMentions.includes(u.email) ||
        atMatches.some(
          (token) =>
            token === firstToken ||
            token === nameLower.replace(/\s+/g, "") ||
            token === emailPrefix ||
            token === "all" ||
            token === "team"
        );

      if (isMentioned) {
        matchedIds.add(uid);
        matchedLabels.add(u.name);
      }
    }
  } catch {
    // Directory lookup failures should not block message delivery
  }

  return {
    mentionLabels: Array.from(matchedLabels),
    mentionedUserIds: Array.from(matchedIds),
  };
}

/**
 * Persist a workspace chat/notification message and broadcast it over Socket.io.
 */
export async function publishWorkspaceMessage({
  MessageModel = WorkspaceMessage,
  UserModel = User,
  ActivityModel = ActivityEvent,
  realtime,
  user,
  payload,
}) {
  const userId = String(user.id ?? user._id);
  const { channel = "general", kind = "message", content, mentions = [], linkedTask = null } = payload;

  const { mentionLabels, mentionedUserIds } = await resolveMentions(UserModel, content, mentions);

  const created = await MessageModel.create({
    channel,
    kind,
    content,
    sender: {
      userId,
      name: user.name,
      email: user.email || "",
      role: user.role || "member",
      title: user.title || "Member",
    },
    mentions: mentionLabels,
    linkedTask,
    readBy: [userId],
  });

  const message = typeof created?.toJSON === "function" ? created.toJSON() : created;

  if (realtime) {
    realtime.emitToWorkspace("chat:new", message);
  }

  if (kind === "alert" || channel === "alerts") {
    await recordActivity({
      ActivityModel,
      realtime,
      type: "chat.alert",
      category: "alert",
      title: `Priority alert from ${user.name}`,
      description: content,
      actor: toActorSummary(user),
      target: {
        kind: "message",
        id: message.id,
        label: `#${channel}`,
        metadata: linkedTask ?? null,
      },
      workspaceName: user.workspaceName || "PulseWorks AI",
      notificationSeverity: "warning",
      emitNotification: true,
    });
  } else if (realtime) {
    const notifyTargets = mentionedUserIds.filter((id) => id !== userId);
    for (const targetId of notifyTargets) {
      realtime.emitToUser(targetId, "notification:new", {
        id: message.id,
        type: "chat.mention",
        category: "chat",
        severity: "info",
        title: `${user.name} mentioned you in #${channel}`,
        message: content,
        actor: toActorSummary(user),
        target: { kind: "message", id: message.id, label: `#${channel}` },
        createdAt: message.createdAt || new Date().toISOString(),
      });
    }
  }

  return message;
}

/**
 * Delete a workspace message if the caller is the message owner or an admin.
 */
export async function removeWorkspaceMessage({
  MessageModel = WorkspaceMessage,
  realtime,
  user,
  messageId,
}) {
  const userId = String(user.id ?? user._id);
  const existing = await MessageModel.findById(messageId);
  if (!existing) {
    throw new AppError("Message not found", 404, "MESSAGE_NOT_FOUND");
  }

  const isOwner = String(existing.sender?.userId) === userId;
  if (!isOwner && user.role !== "admin") {
    throw new AppError("You do not have permission to delete this message", 403, "FORBIDDEN");
  }

  await MessageModel.findByIdAndDelete(messageId);
  if (realtime) {
    realtime.emitToWorkspace("chat:deleted", { id: messageId });
  }

  return { id: messageId };
}
