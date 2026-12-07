import mongoose from "mongoose";

export const CHAT_CHANNELS = ["general", "alerts", "tasks"];
export const MESSAGE_KINDS = ["message", "alert", "task_share"];

function transformMessage(_doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  return ret;
}

const senderSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, trim: true, maxlength: 120, default: "" },
    role: { type: String, trim: true, default: "member" },
    title: { type: String, trim: true, default: "Member" },
  },
  { _id: false }
);

const linkedTaskSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    status: { type: String, trim: true, default: "todo" },
    priority: { type: String, trim: true, default: "medium" },
  },
  { _id: false }
);

const workspaceMessageSchema = new mongoose.Schema(
  {
    channel: {
      type: String,
      enum: CHAT_CHANNELS,
      default: "general",
    },
    kind: {
      type: String,
      enum: MESSAGE_KINDS,
      default: "message",
    },
    content: {
      type: String,
      required: [true, "Message content is required"],
      trim: true,
      minlength: [1, "Message cannot be empty"],
      maxlength: [1000, "Message cannot exceed 1000 characters"],
    },
    sender: {
      type: senderSchema,
      required: true,
    },
    mentions: {
      type: [String],
      default: [],
    },
    linkedTask: {
      type: linkedTaskSchema,
      default: null,
    },
    readBy: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: { transform: transformMessage },
    toObject: { transform: transformMessage },
  }
);

workspaceMessageSchema.index({ channel: 1, createdAt: -1 });
workspaceMessageSchema.index({ createdAt: -1 });

const WorkspaceMessage =
  mongoose.models.WorkspaceMessage ||
  mongoose.model("WorkspaceMessage", workspaceMessageSchema);

export default WorkspaceMessage;
