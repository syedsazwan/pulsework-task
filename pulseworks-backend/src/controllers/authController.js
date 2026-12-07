import ActivityEvent from "../models/ActivityEvent.js";
import User, { hashPassword } from "../models/User.js";
import { recordActivity, toActorSummary } from "../services/activityService.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { clearAuthCookie, setAuthCookie, signAuthToken } from "../utils/jwt.js";
import { pickAllowedFields } from "../utils/sanitize.js";

const SELF_UPDATABLE_FIELDS = ["name", "title", "workspaceName", "theme", "notifications"];

function sanitizeUserOutput(userDoc) {
  const plain = typeof userDoc.toJSON === "function" ? userDoc.toJSON() : { ...userDoc };
  delete plain.passwordHash;
  return plain;
}

export function createAuthController(
  UserModel = User,
  jwtSecret,
  { ActivityModel = ActivityEvent, realtime } = {}
) {
  return {
    register: asyncHandler(async (req, res) => {
      const { name, email, password, title, workspaceName } = req.body;

      const existing = await UserModel.findOne({ email });
      if (existing) {
        throw new AppError("An account with this email already exists", 409, "DUPLICATE_KEY");
      }

      // Public registration always assigns the lowest-privilege "member" role.
      const user = await UserModel.create({
        name,
        email,
        passwordHash: hashPassword(password),
        role: "member",
        title: title || "Member",
        workspaceName: workspaceName || "PulseWorks AI",
        isActive: true,
        lastLoginAt: new Date(),
      });

      const token = signAuthToken(user, jwtSecret);
      setAuthCookie(res, token);

      const safeUser = sanitizeUserOutput(user);
      await recordActivity({
        ActivityModel,
        realtime,
        type: "user.joined",
        category: "team",
        title: "New member joined",
        description: `${safeUser.name} (${safeUser.title || "Member"}) joined the workspace`,
        actor: toActorSummary(safeUser),
        target: {
          kind: "user",
          id: String(safeUser.id ?? safeUser._id ?? ""),
          label: safeUser.name,
        },
        workspaceName: safeUser.workspaceName || "PulseWorks AI",
      });

      res.status(201).json({
        success: true,
        data: { user: safeUser },
      });
    }),

    login: asyncHandler(async (req, res) => {
      const { email, password } = req.body;

      const user = await UserModel.findOne({ email }).select("+passwordHash");
      if (!user || typeof user.verifyPassword !== "function" || !user.verifyPassword(password)) {
        throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
      }

      if (user.isActive === false) {
        throw new AppError("Account has been deactivated. Contact an administrator.", 403, "ACCOUNT_DISABLED");
      }

      const userId = user.id ?? user._id?.toString();
      const updatedUser = await UserModel.findByIdAndUpdate(
        userId,
        { $set: { lastLoginAt: new Date() } },
        { new: true }
      );

      const activeUser = updatedUser || user;
      const token = signAuthToken(activeUser, jwtSecret);
      setAuthCookie(res, token);

      res.status(200).json({
        success: true,
        data: { user: sanitizeUserOutput(activeUser) },
      });
    }),

    logout: asyncHandler(async (_req, res) => {
      clearAuthCookie(res);
      res.status(200).json({
        success: true,
        message: "Signed out successfully",
      });
    }),

    me: asyncHandler(async (req, res) => {
      res.status(200).json({
        success: true,
        data: { user: sanitizeUserOutput(req.user) },
      });
    }),

    updateMe: asyncHandler(async (req, res) => {
      const userId = req.user.id ?? req.user._id?.toString();
      const updates = pickAllowedFields(req.body, SELF_UPDATABLE_FIELDS);

      if (req.body.newPassword) {
        const userWithHash = await UserModel.findById(userId).select("+passwordHash");
        if (
          !userWithHash ||
          typeof userWithHash.verifyPassword !== "function" ||
          !userWithHash.verifyPassword(req.body.currentPassword)
        ) {
          throw new AppError("Current password is incorrect", 401, "INVALID_CREDENTIALS");
        }
        updates.passwordHash = hashPassword(req.body.newPassword);
      }

      const updated = await UserModel.findByIdAndUpdate(
        userId,
        { $set: updates },
        { new: true, runValidators: true }
      );

      if (!updated) {
        throw new AppError("User not found", 404, "USER_NOT_FOUND");
      }

      res.status(200).json({
        success: true,
        data: { user: sanitizeUserOutput(updated) },
      });
    }),
  };
}
