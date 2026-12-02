import mongoose from "mongoose";
import { z } from "zod";
import { isValidDueDate, TASK_PRIORITIES, TASK_STATUSES } from "../models/Task.js";

const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: "Invalid user ObjectId",
  });

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(100, "Title cannot exceed 100 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(500, "Description cannot exceed 500 characters"),
  priority: z.enum(TASK_PRIORITIES, {
    message: "Priority must be high, medium, or low",
  }),
  status: z.enum(TASK_STATUSES, {
    message: "Status must be todo, in-progress, or done",
  }),
  assignee: z
    .string()
    .trim()
    .min(2, "Assignee name must be at least 2 characters")
    .max(50, "Assignee name cannot exceed 50 characters"),
  assigneeUser: objectIdSchema.nullable().optional(),
  createdBy: objectIdSchema.nullable().optional(),
  dueDate: z.string().trim().refine(isValidDueDate, {
    message: "Due date must be a valid YYYY-MM-DD date",
  }),
  tags: z
    .array(z.string().trim().min(1).max(30))
    .max(10, "A task can have at most 10 tags")
    .optional(),
  attachment: z
    .object({
      url:      z.string().url("Attachment URL must be a valid HTTPS URL"),
      publicId: z.string().min(1),
    })
    .nullable()
    .optional(),
});

export const updateTaskSchema = createTaskSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

export const taskQuerySchema = z.object({
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assignee: z.string().trim().max(50).optional(),
  search: z.string().trim().max(100).optional(),
  sortBy: z.enum(["createdAt", "dueDate", "priority", "status", "title"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
