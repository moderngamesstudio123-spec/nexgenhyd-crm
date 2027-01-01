import { z } from "zod";
import { APPLICATION_STATUSES, FOLLOW_UP_TYPES } from "./constants";

const dateFieldSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date")
  .nullable()
  .optional()
  .or(z.literal("").transform(() => null));

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const studentSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  phoneCountryCode: z.string().trim().min(1, "Country code is required").max(6),
  phoneNumber: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length >= 6 && v.length <= 15, {
      message: "Enter a valid phone number (6–15 digits)",
    }),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(160)
    .or(z.literal("")),
  countryOfInterest: z.string().trim().min(1, "Select a country").max(80),
  course: z.string().trim().max(160).optional().default(""),
  university: z.string().trim().max(160).optional().default(""),
  intake: z.string().trim().min(1, "Select an intake").max(60),
  leadSource: z.string().trim().min(1, "Select a lead source").max(60),
  assignedCounselorId: z.string().trim().min(1, "Assign a counselor").optional(),
  status: z.enum(APPLICATION_STATUSES),
  applicationDeadline: dateFieldSchema,
  nextFollowUpDate: dateFieldSchema,
  notes: z.string().trim().max(4000).optional().default(""),
});

export type StudentInput = z.infer<typeof studentSchema>;

export const followUpSchema = z.object({
  note: z.string().trim().min(2, "Please write a short follow-up note").max(2000),
  type: z.enum(
    FOLLOW_UP_TYPES.map((t) => t.value) as [
      (typeof FOLLOW_UP_TYPES)[number]["value"],
      ...(typeof FOLLOW_UP_TYPES)[number]["value"][],
    ]
  ),
  nextFollowUpDate: dateFieldSchema,
  status: z.enum(APPLICATION_STATUSES).optional(),
});

export type FollowUpInput = z.infer<typeof followUpSchema>;

export const createStaffSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  role: z.enum(["admin", "counselor"]),
});

export const updateStaffSchema = z.object({
  role: z.enum(["admin", "counselor"]).optional(),
  active: z.boolean().optional(),
  name: z.string().trim().min(2).max(100).optional(),
});
