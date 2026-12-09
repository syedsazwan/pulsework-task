import { z } from "zod";

export const summarizeTaskSchema = z.object({
  taskId: z.string().trim().max(64).optional(),
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(100, "Title cannot exceed 100 characters"),
  description: z
    .string()
    .trim()
    .min(3, "Description must be at least 3 characters")
    .max(2000, "Description cannot exceed 2000 characters"),
  priority: z.string().trim().max(20).optional(),
  status: z.string().trim().max(30).optional(),
  assignee: z.string().trim().max(50).optional(),
  dueDate: z.string().trim().max(20).optional(),
  tags: z.array(z.string().trim().max(30)).max(10).optional(),
});

const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(2000),
});

export const chatSchema = z.object({
  messages: z
    .array(chatMessageSchema)
    .min(1, "At least one message is required")
    .max(40, "Conversation history cannot exceed 40 messages"),
});
