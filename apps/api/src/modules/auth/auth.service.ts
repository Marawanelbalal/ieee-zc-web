import { createHash, randomBytes } from "node:crypto";
import type { Login } from "@ieee-zc/shared";
import { argon2id, hash, verify } from "argon2";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { sessions, users } from "../../db/schema/auth";
import { AppError } from "../../middleware/error-handler";

const sessionLifetimeMs = 24 * 60 * 60 * 1_000;
const sessionTokenPattern = /^[A-Za-z0-9_-]{43}$/;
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

export async function findSessionUser(token: string | undefined) {
  if (!token || !sessionTokenPattern.test(token)) return null;

  const [user] = await db.select({ id: users.id, email: users.email }).from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, tokenHash(token)), gt(sessions.expiresAt, sql`now()`), eq(users.active, true)));
  return user ?? null;
}

export async function signOut(token: string | undefined) {
  if (!token || !sessionTokenPattern.test(token)) return;
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash(token)));
}
