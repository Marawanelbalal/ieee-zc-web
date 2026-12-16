import type { PermissionScope, SessionActor } from "@ieee-zc/shared";

export function can(actor: SessionActor | null, action: string, scope: PermissionScope): boolean {
  // ponytail: Only global and committee scopes until the event and project tables exist.
  return actor?.grants.some((grant) => grant.action === action && (
    grant.scope.type === "global" ||
    (scope.type === "committee" && grant.scope.committeeId === scope.committeeId)
  )) ?? false;
}
