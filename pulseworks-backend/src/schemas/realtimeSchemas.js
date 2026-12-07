import { z } from "zod";
import { ACTIVITY_CATEGORIES } from "../models/ActivityEvent.js";
import { CHAT_CHANNELS, MESSAGE_KINDS } from "../models/WorkspaceMessage.js";

export const activityQuerySchema = z.object({
  category: z.enum(ACTIVITY_CATEGORIES).optional(),
  unreadOnly: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(40),
});

export const markReadSchema = z.object({
  ids: z.array(z.string().trim().min(1)).max(200).optional(),
  all: z.boolean().optional(),
});

export const chatQuerySchema = z.object({
  channel: z.enum(CHAT_CHANNELS).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(60),
});

export const createMessageSchema = z.object({
  channel: z.enum(CHAT_CHANNELS).default("general"),
  kind: z.enum(MESSAGE_KINDS).default("message"),
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(1000, "Message cannot exceed 1000 characters"),
  mentions: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  linkedTask: z
    .object({
      id: z.string().trim().min(1),
      title: z.string().trim().min(1).max(120),
      status: z.string().trim().max(30).optional(),
      priority: z.string().trim().max(30).optional(),
    })
    .nullable()
    .optional(),
});

export const typingPayloadSchema = z.object({
  channel: z.enum(CHAT_CHANNELS).default("general"),
  isTyping: z.boolean(),
});

export const deleteMessagePayloadSchema = z.object({
  messageId: z.string().trim().min(1, "Message ID is required"),
});
