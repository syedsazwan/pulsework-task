import mongoose from "mongoose";

export const TASK_PRIORITIES = ["critical", "high", "medium", "low"];

export const TASK_STATUSES = ["backlog", "todo", "in-progress", "review", "done"];

export function isValidDueDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsed = new Date(`${date}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
}

function transformTask(_doc, ret) {
  ret.id = ret._id?.toString();
  delete ret._id;
  delete ret.__v;
  return ret;
}

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: [3, "Title must be at least 3 characters"],
      maxlength: [100, "Title cannot exceed 100 characters"],
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: [10, "Description must be at least 10 characters"],
      maxlength: [500, "Description cannot exceed 500 characters"],
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: "medium",
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: "todo",
    },
    assignee: {
      type: String,
      required: true,
      trim: true,
      minlength: [2, "Assignee name must be at least 2 characters"],
      maxlength: [50, "Assignee name cannot exceed 50 characters"],
    },
    assigneeUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    dueDate: {
      type: String,
      required: true,
      validate: {
        validator: isValidDueDate,
        message: "Due date must be a valid YYYY-MM-DD date",
      },
    },
    tags: {
      type: [String],
      default: [],
    },
    attachment: {
      url:      { type: String, default: null },
      publicId: { type: String, default: null },
    },
  },
  {
    timestamps: true,
    toJSON: { transform: transformTask },
    toObject: { transform: transformTask },
  }
);

const Task =
  mongoose.models.Task || mongoose.model("Task", taskSchema);

export default Task;
