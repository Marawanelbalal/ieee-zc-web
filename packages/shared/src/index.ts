import { z } from "zod";

export const healthSchema = z.object({ status: z.literal("ok") });
export type Health = z.infer<typeof healthSchema>;

export const accountEmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const loginSchema = z.strictObject({
  email: accountEmailSchema,
  password: z.string().min(1).max(128),
});
export const bootstrapAccountSchema = loginSchema.extend({
  password: loginSchema.shape.password.min(12),
});
export type Login = z.infer<typeof loginSchema>;
export const sessionTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const committeeIdSchema = z.uuid();
export const committeeEditSchema = z.strictObject({
  name: z.string().trim().min(1).regex(/^[^\0]+$/).optional(),
  publicSummary: z.string().regex(/^[^\0]*$/).optional(),
}).refine(({ name, publicSummary }) => name !== undefined || publicSummary !== undefined);

export type PermissionScope = { type: "global" } | { type: "committee"; committeeId: string };

export type SessionActor = {
  user: { id: string; email: string };
  grants: { action: string; scope: PermissionScope }[];
};

export const assignmentIdSchema = z.uuid();
const assignmentTarget = { userId: z.uuid(), roleId: z.uuid() };
export const assignmentCreateSchema = z.discriminatedUnion("scopeType", [
  z.strictObject({ ...assignmentTarget, scopeType: z.literal("global"), committeeId: z.null().optional() }),
  z.strictObject({ ...assignmentTarget, scopeType: z.literal("committee"), committeeId: committeeIdSchema }),
]);
export type AssignmentCreate = z.infer<typeof assignmentCreateSchema>;

export const eventIdSchema = z.uuid();
// Query values arrive as text, so numbers are coerced. Unknown parameters are rejected.
export const eventListQuerySchema = z.strictObject({
  when: z.enum(["upcoming", "past"]).default("upcoming"),
  q: z.string().trim().min(1).max(100).regex(/^[^\0]+$/).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  type: z.string().trim().min(1).max(50).regex(/^[^\0]+$/).optional(),
  committeeId: committeeIdSchema.optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type EventListQuery = z.infer<typeof eventListQuerySchema>;
