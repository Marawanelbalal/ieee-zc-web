import { assignmentCreateSchema, assignmentIdSchema } from "@ieee-zc/shared";
import { Router } from "express";
import { readSessionToken, requireTrustedOrigin } from "../../middleware/auth";
import { AppError } from "../../middleware/error-handler";
import { requireSessionActor } from "../auth/auth.service";
import { grantAssignment, revokeAssignment } from "./assignments.service";

export const assignmentAdminRoutes = Router();

assignmentAdminRoutes.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

assignmentAdminRoutes.post("/", requireTrustedOrigin, async (req, res) => {
  const actor = await requireSessionActor(readSessionToken(req));
  const input = assignmentCreateSchema.safeParse(req.body);
  if (!input.success) {
    throw new AppError(400, "INVALID_ASSIGNMENT", "Provide a user ID, role ID, and a valid global or committee scope.");
  }
  res.status(201).json(await grantAssignment(actor, input.data));
});

assignmentAdminRoutes.delete("/:assignmentId", requireTrustedOrigin, async (req, res) => {
  const actor = await requireSessionActor(readSessionToken(req));
  const input = assignmentIdSchema.safeParse(req.params.assignmentId);
  if (!input.success) throw new AppError(400, "INVALID_ASSIGNMENT_ID", "Assignment ID must be a UUID.");

  await revokeAssignment(actor, input.data);
  res.sendStatus(204);
});
