import { createHash, randomBytes } from "node:crypto";
import { sessionTokenSchema, type Login, type SessionActor } from "@ieee-zc/shared";
import { argon2id, hash, verify } from "argon2";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { sessions, users } from "../../db/schema/auth";
import { permissions, rolePermissions, userRoles } from "../../db/schema/permissions";
import { AppError } from "../../middleware/error-handler";

const sessionLifetimeMs = 24 * 60 * 60 * 1_000;
// Match the password check's cost even when there is no account for the email.
const dummyHash = "$argon2id$v=19$m=65536,t=3,p=4$izncXi+rGMR0ENFNZffmHw$R1BS1DH2S/oskz7j7wgmbFQnmAhCcg9rUkXbUlALmYg";

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function bootstrapAccount({ email, password }: Login) {
  const passwordHash = await hash(password, { type: argon2id });
  await db.transaction(async (tx) => {
    // Two bootstrap commands must not both see an empty users table.
    await tx.execute(sql`lock table ${users} in share row exclusive mode`);
    const [existing] = await tx.select({ id: users.id }).from(users).limit(1);
    if (existing) throw new AppError(409, "ACCOUNT_ALREADY_BOOTSTRAPPED", "An account already exists.");
    await tx.insert(users).values({ email, passwordHash });
  });
}

export async function signIn({ email, password }: Login) {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  const matches = await verify(user?.passwordHash ?? dummyHash, password);
  if (!user?.active || !matches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionLifetimeMs);
  await db.insert(sessions).values({ tokenHash: tokenHash(token), userId: user.id, expiresAt });
  return { token, expiresAt };
}

export async function findSessionActor(token: string | undefined): Promise<SessionActor | null> {
  const parsed = sessionTokenSchema.safeParse(token);
  if (!parsed.success) return null;

  const rows = await db.selectDistinct({
    user: { id: users.id, email: users.email },
    action: permissions.key,
    scopeType: userRoles.scopeType,
    committeeId: userRoles.committeeId,
  }).from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .leftJoin(userRoles, eq(userRoles.userId, users.id))
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, userRoles.roleId))
    .leftJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(and(eq(sessions.tokenHash, tokenHash(parsed.data)), gt(sessions.expiresAt, sql`now()`), eq(users.active, true)))
    .orderBy(userRoles.scopeType, userRoles.committeeId, permissions.key);
  if (!rows.length) return null;

  const grants: SessionActor["grants"] = [];
  for (const { action, scopeType, committeeId } of rows) {
    if (action === null) continue;
    if (scopeType === "global") grants.push({ action, scope: { type: "global" } });
    if (scopeType === "committee" && committeeId !== null) {
      grants.push({ action, scope: { type: "committee", committeeId } });
    }
  }
  return { user: rows[0].user, grants };
}

export async function requireSessionActor(token: string | undefined) {
  const actor = await findSessionActor(token);
  if (!actor) throw new AppError(401, "INVALID_SESSION", "Sign in to continue.");
  return actor;
}

export async function signOut(token: string | undefined) {
  const parsed = sessionTokenSchema.safeParse(token);
  if (!parsed.success) return;
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash(parsed.data)));
}
