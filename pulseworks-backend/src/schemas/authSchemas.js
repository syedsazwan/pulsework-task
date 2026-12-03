import { z } from "zod";
import { USER_THEMES } from "../models/User.js";

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password cannot exceed 128 characters")
  .refine((val) => /[a-zA-Z]/.test(val) && /\d/.test(val), {
    message: "Password must contain at least one letter and one number",
  });

export const registerSchema = z.object({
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
  password: passwordSchema,
  title: z.string().trim().min(2).max(60).optional(),
  workspaceName: z.string().trim().min(2).max(50).optional(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address")
    .max(120, "Email cannot exceed 120 characters"),
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password cannot exceed 128 characters"),
});

export const updateMeSchema = z
  .object({
    name: z.string().trim().min(2).max(50).optional(),
    title: z.string().trim().min(2).max(60).optional(),
    workspaceName: z.string().trim().min(2).max(50).optional(),
    theme: z.enum(USER_THEMES).optional(),
    notifications: z
      .object({
        emailAlerts: z.boolean().optional(),
        taskReminders: z.boolean().optional(),
        weeklyDigest: z.boolean().optional(),
        slackIntegration: z.boolean().optional(),
      })
      .optional(),
    currentPassword: z.string().min(1).max(128).optional(),
    newPassword: passwordSchema.optional(),
  })
  .refine((data) => !data.newPassword || Boolean(data.currentPassword), {
    message: "Current password is required to set a new password",
    path: ["currentPassword"],
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one profile field to update",
  });
