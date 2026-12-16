import type { AssignmentCreate, SessionActor } from "@ieee-zc/shared";
import { eq } from "drizzle-orm";
import { db } from "../../db/client";
import { users } from "../../db/schema/auth";
import { committees } from "../../db/schema/committees";
import { roles, userRoles } from "../../db/schema/permissions";
import { AppError } from "../../middleware/error-handler";
import { can } from "../auth/permissions";

function authorize(actor: SessionActor) {
  if (!can(actor, "assignments.manage", { type: "global" })) {
    throw new AppError(403, "ASSIGNMENTS_FORBIDDEN", "You do not have permission to manage role assignments.");
  }
}

export async function grantAssignment(actor: SessionActor, input: AssignmentCreate) {
  authorize(actor);
  return db.transaction(async (tx) => {
    // Keep the account active and the referenced rows present until the grant is saved.
    const [user] = await tx.select({ active: users.active }).from(users).where(eq(users.id, input.userId)).for("share");
    if (!user) throw new AppError(404, "ACCOUNT_NOT_FOUND", "Account not found.");
    if (!user.active) throw new AppError(409, "ACCOUNT_INACTIVE", "Cannot grant a role to an inactive account.");

    const [role] = await tx.select({ id: roles.id }).from(roles).where(eq(roles.id, input.roleId)).for("key share");
    if (!role) throw new AppError(404, "ROLE_NOT_FOUND", "Role not found.");

    if (input.scopeType === "committee") {
      const [committee] = await tx.select({ id: committees.id }).from(committees)
        .where(eq(committees.id, input.committeeId)).for("key share");
      if (!committee) throw new AppError(404, "COMMITTEE_NOT_FOUND", "Committee not found.");
    }

    const [assignment] = await tx.insert(userRoles).values(input).onConflictDoNothing({
      target: [userRoles.userId, userRoles.roleId, userRoles.scopeType, userRoles.committeeId],
    }).returning();
    if (!assignment) throw new AppError(409, "ASSIGNMENT_EXISTS", "This role is already granted at that scope.");
    return assignment;
  });
}

export async function revokeAssignment(actor: SessionActor, assignmentId: string) {
  authorize(actor);
  const [assignment] = await db.delete(userRoles).where(eq(userRoles.id, assignmentId)).returning({ id: userRoles.id });
  if (!assignment) throw new AppError(404, "ASSIGNMENT_NOT_FOUND", "Role assignment not found.");
}
