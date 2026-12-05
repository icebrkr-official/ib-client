import "server-only";
import { z } from "zod";
import { CATEGORIES, PROJECT_STATUSES } from "@/lib/constants";

const text = (max: number) => z.string().trim().max(max);
const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .nullable()
  .or(z.literal("").transform(() => null));

export const projectSchema = z.object({
  name: text(160).default(""),
  status: z.enum(PROJECT_STATUSES as [string, ...string[]]).default("planning"),
  phase: text(160).default(""),
  progress: z.coerce.number().int().min(0).max(100).default(0),
  startDate: dateStr.default(null),
  targetDate: dateStr.default(null),
  summary: text(4000).default(""),
});

export const clientCreateSchema = z.object({
  name: text(160).min(2, "Client name is required"),
  industry: text(120).default(""),
  contactName: text(120).default(""),
  contactEmail: z.union([z.literal(""), z.email().max(200)]).default(""),
  welcomeMessage: text(2000).default(""),
  adminIds: z.array(z.string().max(128)).max(50).default([]),
  project: projectSchema.default({
    name: "",
    status: "planning",
    phase: "",
    progress: 0,
    startDate: null,
    targetDate: null,
    summary: "",
  }),
});

export const clientUpdateSchema = z.object({
  name: text(160).min(2).optional(),
  industry: text(120).optional(),
  contactName: text(120).optional(),
  contactEmail: z.union([z.literal(""), z.email().max(200)]).optional(),
  welcomeMessage: text(2000).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  adminIds: z.array(z.string().max(128)).max(50).optional(),
  project: projectSchema.optional(),
});

export const userCreateSchema = z.object({
  email: z.email().max(200).transform((e) => e.toLowerCase()),
  displayName: text(120).min(2, "Name is required"),
  title: text(120).default(""),
  role: z.enum(["super_admin", "admin", "client"]),
  clientId: z.string().max(128).nullable().default(null),
  sendInvite: z.boolean().default(true),
});

export const userUpdateSchema = z.object({
  displayName: text(120).min(2).optional(),
  title: text(120).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  role: z.enum(["super_admin", "admin", "client"]).optional(),
  clientId: z.string().max(128).nullable().optional(),
});

export const categorySchema = z.enum(CATEGORIES as [string, ...string[]]);

export const accessSchema = z.object({
  mode: z.enum(["all", "restricted"]),
  userIds: z.array(z.string().max(128)).max(500).default([]),
});

export const documentUpdateSchema = z.object({
  title: text(200).min(2).optional(),
  description: text(4000).optional(),
  category: categorySchema.optional(),
  status: z.enum(["active", "archived"]).optional(),
  access: accessSchema.optional(),
});

export const updateSchema = z.object({
  clientId: z.string().min(1).max(128),
  title: text(200).min(3, "Title is required"),
  message: text(5000).default(""),
  documentId: z.string().max(128).nullable().default(null),
  sendEmail: z.boolean().default(true),
});

export const legalSchema = z.object({
  kind: z.enum(["nda", "terms"]),
  title: text(200).min(3),
  body: z.string().min(50, "The agreement text is too short").max(100_000),
  requireReacceptance: z.boolean().default(true),
});
