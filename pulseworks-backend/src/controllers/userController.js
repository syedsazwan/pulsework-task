import ActivityEvent from "../models/ActivityEvent.js";
import User, { hashPassword } from "../models/User.js";
import { recordActivity, toActorSummary } from "../services/activityService.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { escapeRegex, pickAllowedFields } from "../utils/sanitize.js";

const ALLOWED_USER_FIELDS = [
  "name",
  "email",
  "role",
  "title",
  "workspaceName",
  "theme",
  "notifications",
  "isActive",
];

export function createUserController(
  UserModel = User,
  { ActivityModel = ActivityEvent, realtime } = {}
) {
  return {
    listUsers: asyncHandler(async (req, res) => {
      const { role, isActive, search, page, limit } = req.validatedQuery ?? {};

      const filter = {};
      if (role) filter.role = role;
      if (typeof isActive === "boolean") filter.isActive = isActive;
      if (search) {
        const safeRegex = { $regex: escapeRegex(search), $options: "i" };
        filter.$or = [{ name: safeRegex }, { email: safeRegex }, { title: safeRegex }];
      }

      const skip = ((page || 1) - 1) * (limit || 50);

      const [users, total] = await Promise.all([
        UserModel.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit || 50),
        UserModel.countDocuments(filter),
      ]);

      res.status(200).json({
        success: true,
        data: users,
        meta: {
          total,
          page: page || 1,
          limit: limit || 50,
          totalPages: Math.max(1, Math.ceil(total / (limit || 50))),
        },
      });
    }),

    getUserById: asyncHandler(async (req, res) => {
      const user = await UserModel.findById(req.params.id);

      if (!user) {
        throw new AppError("User not found", 404, "USER_NOT_FOUND");
      }

      await recordActivity({
        ActivityModel,
        realtime,
        type: "user.updated",
        category: "team",
        title: "Member access updated",
        description: `${req.user?.name || "Admin"} updated ${user.name}'s account (${user.role})`,
        actor: toActorSummary(req.user),
        target: { kind: "user", id: String(user.id ?? user._id ?? ""), label: user.name },
        workspaceName: req.user?.workspaceName || "PulseWorks AI",
      });

      res.status(200).json({
        success: true,
        data: user,
      });
    }),

    createUser: asyncHandler(async (req, res) => {
      const payload = pickAllowedFields(req.body, ALLOWED_USER_FIELDS);

      if (typeof req.body.password === "string" && req.body.password.length > 0) {
        payload.passwordHash = hashPassword(req.body.password);
      }

      const user = await UserModel.create(payload);

      await recordActivity({
        ActivityModel,
        realtime,
        type: "user.joined",
        category: "team",
        title: "Team account provisioned",
        description: `${req.user?.name || "Admin"} added ${user.name} (${user.role})`,
        actor: toActorSummary(req.user),
        target: { kind: "user", id: String(user.id ?? user._id ?? ""), label: user.name },
        workspaceName: req.user?.workspaceName || "PulseWorks AI",
      });

      res.status(201).json({
        success: true,
        data: user,
      });
    }),

    updateUser: asyncHandler(async (req, res) => {
      const payload = pickAllowedFields(req.body, ALLOWED_USER_FIELDS);

      if (typeof req.body.password === "string" && req.body.password.length > 0) {
        payload.passwordHash = hashPassword(req.body.password);
      }

      const user = await UserModel.findByIdAndUpdate(
        req.params.id,
        { $set: payload },
        { new: true, runValidators: true }
      );

      if (!user) {
        throw new AppError("User not found", 404, "USER_NOT_FOUND");
      }

      await recordActivity({
        ActivityModel,
        realtime,
        type: "user.updated",
        category: "team",
        title: "Member access updated",
        description: `${req.user?.name || "Admin"} updated ${user.name}'s account (${user.role})`,
        actor: toActorSummary(req.user),
        target: { kind: "user", id: String(user.id ?? user._id ?? ""), label: user.name },
        workspaceName: req.user?.workspaceName || "PulseWorks AI",
      });

      res.status(200).json({
        success: true,
        data: user,
      });
    }),

    deleteUser: asyncHandler(async (req, res) => {
      const currentUserId = req.user?.id ?? req.user?._id?.toString();
      if (currentUserId && req.params.id === currentUserId) {
        throw new AppError("Administrators cannot delete their own active account", 400, "SELF_DELETE_FORBIDDEN");
      }

      const deleted = await UserModel.findByIdAndDelete(req.params.id);

      if (!deleted) {
        throw new AppError("User not found", 404, "USER_NOT_FOUND");
      }

      await recordActivity({
        ActivityModel,
        realtime,
        type: "user.deleted",
        category: "team",
        title: "Member removed",
        description: `${req.user?.name || "Admin"} removed ${deleted.name || "a team member"}`,
        actor: toActorSummary(req.user),
        target: { kind: "user", id: deleted.id ?? deleted._id?.toString(), label: deleted.name || "Member" },
        workspaceName: req.user?.workspaceName || "PulseWorks AI",
        notificationSeverity: "warning",
      });

      res.status(200).json({
        success: true,
        message: "User deleted successfully",
        data: { id: deleted.id ?? deleted._id?.toString() },
      });
    }),
  };
}
