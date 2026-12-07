import ActivityEvent from "../models/ActivityEvent.js";
import Task from "../models/Task.js";
import User from "../models/User.js";
import { recordActivity, toActorSummary } from "../services/activityService.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { escapeRegex, pickAllowedFields } from "../utils/sanitize.js";

const ALLOWED_TASK_FIELDS = [
  "title",
  "description",
  "priority",
  "status",
  "assignee",
  "assigneeUser",
  "createdBy",
  "dueDate",
  "tags",
  "attachment",
];

async function verifyUserReferences(UserModel, payload) {
  if (payload.assigneeUser) {
    const exists = await UserModel.exists({ _id: payload.assigneeUser });
    if (!exists) {
      throw new AppError("Referenced assigneeUser does not exist", 404, "USER_NOT_FOUND");
    }
  }
  if (payload.createdBy) {
    const exists = await UserModel.exists({ _id: payload.createdBy });
    if (!exists) {
      throw new AppError("Referenced createdBy user does not exist", 404, "USER_NOT_FOUND");
    }
  }
}

export function createTaskController(
  TaskModel = Task,
  UserModel = User,
  { ActivityModel = ActivityEvent, realtime } = {}
) {
  return {
    listTasks: asyncHandler(async (req, res) => {
      const { status, priority, assignee, search, sortBy, order, page, limit } =
        req.validatedQuery ?? {};

      const filter = {};
      if (status) filter.status = status;
      if (priority) filter.priority = priority;
      if (assignee) {
        filter.assignee = { $regex: escapeRegex(assignee), $options: "i" };
      }
      if (search) {
        const safeRegex = { $regex: escapeRegex(search), $options: "i" };
        filter.$or = [
          { title: safeRegex },
          { description: safeRegex },
          { assignee: safeRegex },
        ];
      }

      const sortDirection = order === "asc" ? 1 : -1;
      const sortSpec = { [sortBy || "createdAt"]: sortDirection };
      const skip = ((page || 1) - 1) * (limit || 50);

      const [tasks, total] = await Promise.all([
        TaskModel.find(filter)
          .populate("assigneeUser", "name email role title")
          .sort(sortSpec)
          .skip(skip)
          .limit(limit || 50),
        TaskModel.countDocuments(filter),
      ]);

      res.status(200).json({
        success: true,
        data: tasks,
        meta: {
          total,
          page: page || 1,
          limit: limit || 50,
          totalPages: Math.max(1, Math.ceil(total / (limit || 50))),
        },
      });
    }),

    getTaskById: asyncHandler(async (req, res) => {
      const task = await TaskModel.findById(req.params.id).populate(
        "assigneeUser",
        "name email role title"
      );

      if (!task) {
        throw new AppError("Task not found", 404, "TASK_NOT_FOUND");
      }

      res.status(200).json({
        success: true,
        data: task,
      });
    }),

    createTask: asyncHandler(async (req, res) => {
      const payload = pickAllowedFields(req.body, ALLOWED_TASK_FIELDS);
      const currentUserId = req.user?.id ?? req.user?._id?.toString();
      if (!payload.createdBy && currentUserId) {
        payload.createdBy = currentUserId;
      }
      await verifyUserReferences(UserModel, payload);

      const task = await TaskModel.create(payload);
      const taskJson = typeof task?.toJSON === "function" ? task.toJSON() : task;

      if (realtime) {
        realtime.emitToWorkspace("task:created", taskJson);
      }

      await recordActivity({
        ActivityModel,
        realtime,
        type: "task.created",
        category: "task",
        title: "New task created",
        description: `${req.user?.name || "A teammate"} created "${taskJson.title}" assigned to ${taskJson.assignee}`,
        actor: toActorSummary(req.user),
        target: {
          kind: "task",
          id: String(taskJson.id ?? taskJson._id ?? ""),
          label: taskJson.title,
          metadata: { status: taskJson.status, priority: taskJson.priority, assignee: taskJson.assignee },
        },
        workspaceName: req.user?.workspaceName || "PulseWorks AI",
      });

      res.status(201).json({
        success: true,
        data: task,
      });
    }),

    updateTask: asyncHandler(async (req, res) => {
      const payload = pickAllowedFields(req.body, ALLOWED_TASK_FIELDS);
      await verifyUserReferences(UserModel, payload);

      const task = await TaskModel.findByIdAndUpdate(
        req.params.id,
        { $set: payload },
        { new: true, runValidators: true }
      ).populate("assigneeUser", "name email role title");

      if (!task) {
        throw new AppError("Task not found", 404, "TASK_NOT_FOUND");
      }

      const taskJson = typeof task?.toJSON === "function" ? task.toJSON() : task;

      if (realtime) {
        realtime.emitToWorkspace("task:updated", taskJson);
      }

      const statusNote = payload.status ? ` (status: ${payload.status})` : "";
      await recordActivity({
        ActivityModel,
        realtime,
        type: "task.updated",
        category: "task",
        title: "Task updated",
        description: `${req.user?.name || "A teammate"} updated "${taskJson.title}"${statusNote}`,
        actor: toActorSummary(req.user),
        target: {
          kind: "task",
          id: String(taskJson.id ?? taskJson._id ?? ""),
          label: taskJson.title,
          metadata: { status: taskJson.status, priority: taskJson.priority },
        },
        workspaceName: req.user?.workspaceName || "PulseWorks AI",
      });

      res.status(200).json({
        success: true,
        data: task,
      });
    }),

    deleteTask: asyncHandler(async (req, res) => {
      const deleted = await TaskModel.findByIdAndDelete(req.params.id);

      if (!deleted) {
        throw new AppError("Task not found", 404, "TASK_NOT_FOUND");
      }

      const deletedId = deleted.id ?? deleted._id?.toString();
      if (realtime) {
        realtime.emitToWorkspace("task:deleted", { id: deletedId });
      }

      await recordActivity({
        ActivityModel,
        realtime,
        type: "task.deleted",
        category: "task",
        title: "Task deleted",
        description: `${req.user?.name || "Admin"} deleted "${deleted.title || "a task"}"`,
        actor: toActorSummary(req.user),
        target: {
          kind: "task",
          id: deletedId,
          label: deleted.title || "Task",
        },
        workspaceName: req.user?.workspaceName || "PulseWorks AI",
        notificationSeverity: "warning",
      });

      res.status(200).json({
        success: true,
        message: "Task deleted successfully",
        data: { id: deletedId },
      });
    }),

    clearAllTasks: asyncHandler(async (req, res) => {
      const result = await TaskModel.deleteMany({});

      if (realtime) {
        realtime.emitToWorkspace("task:cleared", { clearedBy: req.user?.name || "Admin" });
      }

      await recordActivity({
        ActivityModel,
        realtime,
        type: "task.cleared",
        category: "task",
        title: "All tasks cleared",
        description: `${req.user?.name || "Admin"} cleared ${result.deletedCount ?? 0} workspace tasks`,
        actor: toActorSummary(req.user),
        target: { kind: "workspace", id: null, label: "Tasks" },
        workspaceName: req.user?.workspaceName || "PulseWorks AI",
        notificationSeverity: "warning",
      });

      res.status(200).json({
        success: true,
        message: "All tasks cleared successfully",
        deletedCount: result.deletedCount ?? 0,
      });
    }),
  };
}
