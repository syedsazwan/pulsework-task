import ActivityEvent from "../models/ActivityEvent.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { escapeRegex } from "../utils/sanitize.js";

export function createActivityController(ActivityModel = ActivityEvent, realtime) {
  return {
    listActivities: asyncHandler(async (req, res) => {
      const userId = String(req.user.id ?? req.user._id);
      const { category, unreadOnly, search, page = 1, limit = 40 } = req.validatedQuery ?? {};

      const filter = {};
      if (category) filter.category = category;
      if (search) {
        const safeRegex = { $regex: escapeRegex(search), $options: "i" };
        filter.$or = [
          { title: safeRegex },
          { description: safeRegex },
          { "actor.name": safeRegex },
        ];
      }

      const allMatching = await ActivityModel.find(filter).sort({ createdAt: -1 });
      const unreadCount = allMatching.filter(
        (item) => !Array.isArray(item.readBy) || !item.readBy.includes(userId)
      ).length;

      const filtered = unreadOnly
        ? allMatching.filter((item) => !Array.isArray(item.readBy) || !item.readBy.includes(userId))
        : allMatching;

      const total = filtered.length;
      const skip = (page - 1) * limit;
      const items = filtered.slice(skip, skip + limit);

      res.status(200).json({
        success: true,
        data: items,
        meta: {
          total,
          unreadCount,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    }),

    markRead: asyncHandler(async (req, res) => {
      const userId = String(req.user.id ?? req.user._id);
      const { ids, all } = req.body ?? {};

      const filter =
        all || !Array.isArray(ids) || ids.length === 0
          ? {}
          : { _id: { $in: ids } };

      if (typeof ActivityModel.updateMany === "function") {
        await ActivityModel.updateMany(filter, { $addToSet: { readBy: userId } });
      } else {
        const targetIds = all || !Array.isArray(ids) ? null : new Set(ids.map(String));
        const items = await ActivityModel.find({});
        await Promise.all(
          items
            .filter((item) => !targetIds || targetIds.has(String(item.id)))
            .map((item) => {
              const current = Array.isArray(item.readBy) ? item.readBy : [];
              if (current.includes(userId)) return Promise.resolve();
              return ActivityModel.findByIdAndUpdate(item.id, {
                $set: { readBy: [...current, userId] },
              });
            })
        );
      }

      if (realtime) {
        realtime.emitToUser(userId, "activity:read", {
          ids: all ? "all" : ids ?? "all",
        });
      }

      res.status(200).json({
        success: true,
        message: "Notifications marked as read",
      });
    }),

    clearActivities: asyncHandler(async (req, res) => {
      const result = await ActivityModel.deleteMany({});
      const actorName = req.user?.name || "Administrator";

      if (realtime) {
        realtime.emitToWorkspace("activity:cleared", { clearedBy: actorName });
      }

      res.status(200).json({
        success: true,
        message: "Workspace activity feed cleared",
        deletedCount: result?.deletedCount ?? 0,
      });
    }),
  };
}
