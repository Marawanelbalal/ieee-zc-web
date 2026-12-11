import { committeeEditSchema } from "@ieee-zc/shared";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { committees } from "../../db/schema/committees";
import { AppError } from "../../middleware/error-handler";

const committeeFields = {
  id: committees.id,
  slug: committees.slug,
  name: committees.name,
  publicSummary: committees.publicSummary,
};

export function listPublicCommittees() {
  return db.select(committeeFields).from(committees)
    .where(and(eq(committees.active, true), eq(committees.contentState, "published")))
    .orderBy(committees.name, committees.id);
}

export async function editCommittee(committeeId: string, input: unknown) {
  const edit = committeeEditSchema.safeParse(input);
  if (!edit.success) {
    throw new AppError(400, "INVALID_COMMITTEE_EDIT", "Provide a nonblank name, a public summary, or both.");
  }

  const [committee] = await db.update(committees)
    .set({ ...edit.data, updatedAt: sql`now()` })
    .where(eq(committees.id, committeeId))
    .returning(committeeFields);

  if (!committee) throw new AppError(404, "COMMITTEE_NOT_FOUND", "Committee not found.");
  return committee;
}
