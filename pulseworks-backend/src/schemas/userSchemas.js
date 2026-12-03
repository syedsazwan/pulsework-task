import { z } from "zod";
import { USER_ROLES, USER_THEMES } from "../models/User.js";

const notificationsInputSchema = z
  .object({
    emailAlerts: z.boolean().optional(),
    taskReminders: z.boolean().optional(),
    weeklyDigest: z.boolean().optional(),
    slackIntegration: z.boolean().optional(),
  })
  .optional();

export const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name cannot exceed 50 characters"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address")
    .max(120, "Email cannot exceed 120 characters"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password cannot exceed 128 characters")
    .optional(),
  role: z.enum(USER_ROLES).default("member"),
  title: z.string().trim().min(2).max(60).default("Member"),
  workspaceName: z.string().trim().min(2).max(50).default("PulseWorks AI"),
  theme: z.enum(USER_THEMES).default("light"),
  notifications: notificationsInputSchema,
  isActive: z.boolean().default(true),
});

export const updateUserSchema = createUserSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

export const userQuerySchema = z.object({
  role: z.enum(USER_ROLES).optional(),
  isActive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
