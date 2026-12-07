import ActivityEvent from "../models/ActivityEvent.js";
import User from "../models/User.js";
import WorkspaceMessage from "../models/WorkspaceMessage.js";
import { publishWorkspaceMessage, removeWorkspaceMessage } from "../services/chatService.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createChatController({
  MessageModel = WorkspaceMessage,
  UserModel = User,
  ActivityModel = ActivityEvent,
  realtime,
} = {}) {
  return {
    listMessages: asyncHandler(async (req, res) => {
      const userId = String(req.user.id ?? req.user._id);
      const { channel, limit = 60 } = req.validatedQuery ?? {};

      const filter = {};
      if (channel) filter.channel = channel;

      const latestDesc = await MessageModel.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit);

      const messages = [...latestDesc].reverse();
      const unreadCount = messages.filter(
        (m) => !Array.isArray(m.readBy) || !m.readBy.includes(userId)
      ).length;

      res.status(200).json({
        success: true,
        data: messages,
        meta: {
          total: messages.length,
          unreadCount,
          channel: channel || "all",
        },
      });
    }),

    createMessage: asyncHandler(async (req, res) => {
      const message = await publishWorkspaceMessage({
        MessageModel,
        UserModel,
        ActivityModel,
        realtime,
        user: req.user,
        payload: req.body,
      });

      res.status(201).json({
        success: true,
        data: message,
      });
    }),

    markRead: asyncHandler(async (req, res) => {
      const userId = String(req.user.id ?? req.user._id);
      const { ids, all } = req.body ?? {};
      const filter =
        all || !Array.isArray(ids) || ids.length === 0
          ? {}
          : { _id: { $in: ids } };

      if (typeof MessageModel.updateMany === "function") {
        await MessageModel.updateMany(filter, { $addToSet: { readBy: userId } });
      } else {
        const targetIds = all || !Array.isArray(ids) ? null : new Set(ids.map(String));
        const items = await MessageModel.find({});
        await Promise.all(
          items
            .filter((item) => !targetIds || targetIds.has(String(item.id)))
            .map((item) => {
              const current = Array.isArray(item.readBy) ? item.readBy : [];
              if (current.includes(userId)) return Promise.resolve();
              return MessageModel.findByIdAndUpdate(item.id, {
                $set: { readBy: [...current, userId] },
              });
            })
        );
      }

      res.status(200).json({
        success: true,
        message: "Chat messages marked as read",
      });
    }),

    deleteMessage: asyncHandler(async (req, res) => {
      const data = await removeWorkspaceMessage({
        MessageModel,
        realtime,
        user: req.user,
        messageId: req.params.id,
      });

      res.status(200).json({
        success: true,
        message: "Message deleted successfully",
        data,
      });
    }),

    listMembers: asyncHandler(async (_req, res) => {
      const users = await UserModel.find({ isActive: true }).sort({ createdAt: 1 });
      const directory = users.map((u) => ({
        id: String(u.id ?? u._id),
        name: u.name,
        email: u.email,
        role: u.role,
        title: u.title || "Member",
        workspaceName: u.workspaceName || "PulseWorks AI",
      }));

      res.status(200).json({
        success: true,
        data: directory,
      });
    }),
  };
}
