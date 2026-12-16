import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import type { PermissionScope, SessionActor } from "@ieee-zc/shared";
import { eq, sql } from "drizzle-orm";
import express from "express";
import { db } from "../src/db/client";
import { applyMigrations } from "../src/db/migrations";
import { sessions, users } from "../src/db/schema/auth";
import { committees } from "../src/db/schema/committees";
import { permissions, rolePermissions, roles, userRoles } from "../src/db/schema/permissions";
import { env } from "../src/env";
import { errorHandler } from "../src/middleware/error-handler";
import { findSessionActor } from "../src/modules/auth/auth.service";
import { can } from "../src/modules/auth/permissions";
import { routes } from "../src/routes";

after(() => db.$client.end());

const globalScope: PermissionScope = { type: "global" };

test("permission checks match the action and scope", () => {
  const committeeScope = { type: "committee", committeeId: "123e4567-e89b-42d3-a456-426614174000" } as const;
  const otherCommittee = { type: "committee", committeeId: "123e4567-e89b-42d3-a456-426614174001" } as const;
  const actor: SessionActor = {
    user: { id: "123e4567-e89b-42d3-a456-426614174002", email: "admin@example.test" },
    grants: [
      { action: "committees.edit", scope: committeeScope },
      { action: "content.publish", scope: globalScope },
    ],
  };

  assert.ok(can(actor, "committees.edit", committeeScope));
  assert.ok(can(actor, "content.publish", globalScope));
  assert.ok(can(actor, "content.publish", otherCommittee));
  assert.equal(can(actor, "committees.edit", otherCommittee), false);
  assert.equal(can(actor, "committees.edit", globalScope), false);
  assert.equal(can(actor, "committees.delete", committeeScope), false);
  assert.equal(can(null, "committees.edit", committeeScope), false);
});

test("bootstrap, sign in, and resolve current grants until sign-out", async (t) => {
  assert.equal(process.env.IEEE_ZC_AUTH_TEST, "1", "Use a fresh disposable local database for this check.");
  await applyMigrations();
  assert.deepEqual(await db.select({ id: users.id }).from(users).limit(1), [], "The database must have no accounts.");

  const credentials = { email: "admin@example.test", password: randomBytes(18).toString("base64url") };
  const bootstrap = () => spawnSync(process.execPath, ["--import", "tsx", "apps/api/src/modules/auth/bootstrap-account.ts"], {
    cwd: fileURLToPath(new URL("../../../", import.meta.url)),
    input: JSON.stringify({ ...credentials, email: ` ${credentials.email.toUpperCase()} ` }),
    encoding: "utf8",
    timeout: 15_000,
  });
  const setup = bootstrap();
  assert.equal(setup.status, 0, setup.stderr || setup.error?.message);
  t.after(async () => { await db.delete(users).where(eq(users.email, credentials.email)); });
  const [user] = await db.select().from(users);
  assert.equal(user.email, credentials.email);
  assert.match(user.passwordHash, /^\$argon2id\$/);
  const duplicate = bootstrap();
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.stderr, /An account already exists/);

  const app = express();
  app.use(express.json());
  app.use("/api", routes);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}/api/auth`;
  const login = (body: typeof credentials, origin = env.AUTH_ORIGIN) => fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const logout = (cookie: string, origin = env.AUTH_ORIGIN) => fetch(`${baseUrl}/logout`, {
    method: "POST",
    headers: { Origin: origin, Cookie: cookie },
  });
  const me = (cookie?: string) => fetch(`${baseUrl}/me`, { headers: cookie ? { Cookie: cookie } : {} });
  const assertInvalidSession = async (cookie?: string) => {
    const response = await me(cookie);
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "INVALID_SESSION");
  };
  await assertInvalidSession();
  await assertInvalidSession("ieee_zc_session=invalid");
  await assertInvalidSession(`ieee_zc_session=${randomBytes(32).toString("base64url")}`);

  const wrongOrigin = "https://different-origin.invalid";
  assert.equal((await login(credentials, wrongOrigin)).status, 403);
  const badCredentials = { ...credentials, password: "wrong password" };
  assert.equal((await login(badCredentials)).status, 401);
  assert.deepEqual(await db.select().from(sessions), []);

  const response = await login(credentials);
  assert.equal(response.status, 204);
  const setCookie = response.headers.get("set-cookie");
  assert.ok(setCookie);
  assert.match(setCookie, /; HttpOnly/);
  assert.match(setCookie, /; SameSite=Lax/);
  assert.equal(setCookie.includes("; Secure"), env.AUTH_ORIGIN.startsWith("https:"));
  const [cookie] = setCookie.split(";");
  const token = cookie.slice(cookie.indexOf("=") + 1);
  const [stored] = await db.select().from(sessions);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  assert.equal(stored.tokenHash, tokenHash);
  const account = { user: { id: user.id, email: user.email }, grants: [] };
  const current = await me(cookie);
  assert.equal(current.status, 200);
  assert.equal(current.headers.get("cache-control"), "no-store");
  assert.deepEqual(await current.json(), account);

  const suffix = user.id;
  const [committee] = await db.insert(committees).values({ slug: `demo-${suffix}`, name: "Demo committee" }).returning();
  t.after(() => db.delete(committees).where(eq(committees.id, committee.id)));
  const [role] = await db.insert(roles).values({ name: `demo-editor-${suffix}` }).returning();
  t.after(() => db.delete(roles).where(eq(roles.id, role.id)));
  const [permission] = await db.insert(permissions).values({ key: `demo.edit-${suffix}` }).returning();
  t.after(() => db.delete(permissions).where(eq(permissions.id, permission.id)));
  await db.insert(rolePermissions).values({ roleId: role.id, permissionId: permission.id });

  const globalGrant = { userId: user.id, roleId: role.id, scopeType: "global" } as const;
  const committeeGrant = { ...globalGrant, scopeType: "committee", committeeId: committee.id } as const;
  const [globalAssignment, committeeAssignment] = await db.insert(userRoles).values([globalGrant, committeeGrant]).returning();
  // Drizzle wraps PostgreSQL errors; check the underlying SQLSTATE.
  const hasCode = (code: string) => (error: unknown) =>
    error instanceof Error && (error.cause as { code?: string } | undefined)?.code === code;
  await assert.rejects(db.insert(userRoles).values(globalGrant), hasCode("23505"));
  await assert.rejects(db.insert(userRoles).values(committeeGrant), hasCode("23505"));
  await assert.rejects(db.insert(userRoles).values({ ...globalGrant, committeeId: committee.id }), hasCode("23514"));
  await assert.rejects(db.insert(userRoles).values({ ...committeeGrant, committeeId: null }), hasCode("23514"));
  await assert.rejects(db.execute(sql`insert into ${userRoles} (user_id, role_id, scope_type)
    values (${user.id}, ${role.id}, 'event')`), hasCode("23514"));

  assert.deepEqual(await (await me(cookie)).json(), {
    ...account,
    grants: [
      { action: permission.key, scope: { type: "committee", committeeId: committee.id } },
      { action: permission.key, scope: globalScope },
    ],
  });
  await db.delete(userRoles).where(eq(userRoles.id, globalAssignment.id));
  assert.deepEqual(await (await me(cookie)).json(), {
    ...account,
    grants: [{ action: permission.key, scope: { type: "committee", committeeId: committee.id } }],
  });
  assert.equal(can(await findSessionActor(token), permission.key, globalScope), false);
  await db.delete(userRoles).where(eq(userRoles.id, committeeAssignment.id));
  assert.deepEqual(await (await me(cookie)).json(), account);

  assert.equal((await logout(cookie, wrongOrigin)).status, 403);
  assert.deepEqual(await findSessionActor(token), account);
  await db.update(users).set({ active: false }).where(eq(users.id, user.id));
  await assertInvalidSession(cookie);
  await db.update(users).set({ active: true }).where(eq(users.id, user.id));
  await db.update(sessions).set({
    createdAt: sql`now() - interval '2 hours'`,
    expiresAt: sql`now() - interval '1 hour'`,
  }).where(eq(sessions.tokenHash, tokenHash));
  await assertInvalidSession(cookie);
  await db.update(sessions).set({ expiresAt: sql`now() + interval '1 hour'` }).where(eq(sessions.tokenHash, tokenHash));
  assert.deepEqual(await findSessionActor(token), account);

  const signedOut = await logout(cookie);
  assert.equal(signedOut.status, 204);
  assert.match(signedOut.headers.get("set-cookie") ?? "", /^ieee_zc_session=;/);
  await assertInvalidSession(cookie);
  assert.deepEqual(await db.select().from(sessions), []);

  for (let attempt = 1; attempt < 10; attempt++) {
    assert.equal((await login(badCredentials)).status, 401);
  }
  assert.equal((await login(credentials)).status, 429);
});
