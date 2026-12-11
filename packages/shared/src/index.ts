import { z } from "zod";

export const healthSchema = z.object({ status: z.literal("ok") });
export type Health = z.infer<typeof healthSchema>;

export const committeeIdSchema = z.uuid();
export const committeeEditSchema = z.strictObject({
  name: z.string().trim().min(1).regex(/^[^\0]+$/).optional(),
  publicSummary: z.string().regex(/^[^\0]*$/).optional(),
}).refine(({ name, publicSummary }) => name !== undefined || publicSummary !== undefined);
