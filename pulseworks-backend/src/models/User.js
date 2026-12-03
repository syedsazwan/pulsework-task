import crypto from "node:crypto";
import mongoose from "mongoose";

export const USER_ROLES = ["admin", "member"];
export const USER_THEMES = ["light", "dark"];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const notificationsSchema = new mongoose.Schema(
  {
    emailAlerts: { type: Boolean, default: true },
    taskReminders: { type: Boolean, default: true },
    weeklyDigest: { type: Boolean, default: false },
    slackIntegration: { type: Boolean, default: false },
  },
  { _id: false }
);

function transformUser(_doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash;
  return ret;
}

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [50, "Name cannot exceed 50 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: [120, "Email cannot exceed 120 characters"],
      validate: {
        validator: (value) => EMAIL_REGEX.test(value),
        message: "Enter a valid email address",
      },
    },
    passwordHash: {
      type: String,
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: "Role must be admin or member",
      },
      default: "member",
    },
    title: {
      type: String,
      trim: true,
      maxlength: [60, "Title cannot exceed 60 characters"],
      default: "Member",
    },
    workspaceName: {
      type: String,
      trim: true,
      minlength: [2, "Workspace name must be at least 2 characters"],
      maxlength: [50, "Workspace name cannot exceed 50 characters"],
      default: "PulseWorks AI",
    },
    theme: {
      type: String,
      enum: {
        values: USER_THEMES,
        message: "Theme must be light or dark",
      },
      default: "light",
    },
    notifications: {
      type: notificationsSchema,
      default: () => ({}),
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: transformUser },
    toObject: { transform: transformUser },
  }
);

userSchema.index({ role: 1 });

/**
 * Hash a plaintext password using scrypt with a random 16-byte salt.
 */
export function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * Verify a plaintext password against a stored scrypt hash.
 */
userSchema.methods.verifyPassword = function verifyPassword(plainPassword) {
  if (!this.passwordHash || typeof plainPassword !== "string") {
    return false;
  }
  const [salt, keyHex] = this.passwordHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuffer = Buffer.from(keyHex, "hex");
  const derivedBuffer = crypto.scryptSync(plainPassword, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
};

userSchema.methods.setPassword = function setPassword(plainPassword) {
  this.passwordHash = hashPassword(plainPassword);
};

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
