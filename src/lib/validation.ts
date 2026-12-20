import { z } from "zod";

export const ACADEMIC_YEARS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "Postgraduate",
  "PhD",
] as const;

export const memberSchema = z.object({
  member_name: z.string().trim().min(2, "Member name must be at least 2 characters").max(120),
  member_email: z.string().trim().toLowerCase().email("Enter a valid email address").max(180),
  department: z.string().trim().min(2, "Department is required").max(100),
  academic_year: z.string().trim().min(2, "Academic year is required").max(40),
});

export const teamRegistrationSchema = z.object({
  team_name: z.string().trim().min(2, "Team name is required").max(120),
  project_title: z.string().trim().min(3, "Project title is required").max(160),
  category: z.string().trim().min(2, "Select a project category").max(80),
  problem_statement: z.string().trim().min(20, "Problem statement must be at least 20 characters").max(1500),
  proposed_solution: z.string().trim().min(20, "Proposed solution must be at least 20 characters").max(1500),
  short_description: z.string().trim().min(15, "Short description must be at least 15 characters").max(500),
  leader_name: z.string().trim().min(2, "Team leader name is required").max(120),
  leader_email: z.string().trim().toLowerCase().email("Enter a valid leader email").max(180),
  leader_phone: z
    .string()
    .trim()
    .regex(/^[+\d\s\-()]{8,20}$/, "Enter a valid mobile number"),
  college: z.string().trim().min(2, "College name is required").max(180),
  department: z.string().trim().min(2, "Department is required").max(100),
  academic_year: z.string().trim().min(2, "Academic year is required").max(40),
  members: z.array(memberSchema).default([]),
  terms_accepted: z.literal(true, {
    errorMap: () => ({ message: "You must accept the registration terms and declaration" }),
  }),
});

export type TeamRegistrationInput = z.infer<typeof teamRegistrationSchema>;

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(10).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "OTP must be a 6-digit code")
    .optional(),
}).refine((d) => Boolean(d.token) || (Boolean(d.email) && Boolean(d.otp)), {
  message: "Provide either a verification token or email with 6-digit OTP",
});

export const sendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  teamId: z.string().uuid("Invalid team ID").optional(),
});

export const adminStatusUpdateSchema = z.object({
  teamId: z.string().uuid(),
  status: z.enum(["confirmed", "cancelled"]),
  reason: z.string().trim().max(300).optional(),
});

export const adminEventUpdateSchema = z.object({
  name: z.string().trim().min(3).max(160),
  tagline: z.string().trim().min(3).max(200),
  organization: z.string().trim().min(3).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  event_date: z.string().nullable().optional(),
  registration_deadline: z.string().nullable().optional(),
  venue: z.string().trim().min(3).max(200),
  contact_email: z.string().trim().email().max(180),
  contact_phone: z.string().trim().max(40).nullable().optional(),
  min_team_size: z.number().int().min(1).max(10),
  max_team_size: z.number().int().min(1).max(15),
  categories: z.array(z.string().trim().min(2).max(60)).min(1),
  is_registration_open: z.boolean(),
  id_prefix: z.string().trim().min(2).max(20),
}).refine((d) => d.max_team_size >= d.min_team_size, {
  message: "Maximum team size must be greater than or equal to minimum team size",
  path: ["max_team_size"],
});
