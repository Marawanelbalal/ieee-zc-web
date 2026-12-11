import { committeeIdSchema } from "@ieee-zc/shared";
import { Router } from "express";
import { AppError } from "../../middleware/error-handler";
import { editCommittee, listPublicCommittees } from "./committees.service";

export const committeeRoutes = Router();
export const committeeAdminRoutes = Router();

committeeRoutes.get("/", async (_req, res) => {
  res.json(await listPublicCommittees());
});

// ponytail: Mount under /admin/committees once scoped edit authorization is wired.
committeeAdminRoutes.patch("/:committeeId", async (req, res) => {
  const committeeId = committeeIdSchema.safeParse(req.params.committeeId);
  if (!committeeId.success) {
    throw new AppError(400, "INVALID_COMMITTEE_ID", "Committee ID must be a UUID.");
  }

  res.json(await editCommittee(committeeId.data, req.body));
});
