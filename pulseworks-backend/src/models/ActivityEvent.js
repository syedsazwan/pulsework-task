import mongoose from "mongoose";

export const ACTIVITY_TYPES = [
  "task.created",
  "task.updated",
  "task.deleted",
  "task.cleared",
  "user.joined",
  "user.updated",
  "user.deleted",
  "chat.alert",
  "system.notice",
];

export const ACTIVITY_CATEGORIES = ["task", "team", "alert", "system"];

function transformActivity(_doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  return ret;
}

const actorSchema = new mongoose.Schema(
  {
    userId: { type: String, default: null },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, trim: true, maxlength: 120, default: "" },
    role: { type: String, trim: true, default: "member" },
  },
  { _id: false }
);

const targetSchema = new mongoose.Schema(
  {
    kind: { type: String, trim: true, default: "workspace" },
    id: { type: String, default: null },
    label: { type: String, trim: true, maxlength: 160, default: "" },
    metadata: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const activityEventSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: ACTIVITY_TYPES,
    },
    category: {
      type: String,
      required: true,
      enum: ACTIVITY_CATEGORIES,
      default: "task",
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    actor: {
      type: actorSchema,
      required: true,
    },
    target: {
      type: targetSchema,
      default: () => ({ kind: "workspace", id: null, label: "" }),
    },
    workspaceName: {
      type: String,
      trim: true,
      default: "PulseWorks AI",
    },
    readBy: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: { transform: transformActivity },
    toObject: { transform: transformActivity },
  }
);

activityEventSchema.index({ createdAt: -1 });
activityEventSchema.index({ category: 1, createdAt: -1 });

const ActivityEvent =
  mongoose.models.ActivityEvent ||
  mongoose.model("ActivityEvent", activityEventSchema);

export default ActivityEvent;
