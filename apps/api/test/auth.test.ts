import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { eq, sql } from "drizzle-orm";
import express from "express";
import { db } from "../src/db/client";
import { applyMigrations } from "../src/db/migrations";
import { sessions, users } from "../src/db/schema/auth";
import { env } from "../src/env";
import { errorHandler } from "../src/middleware/error-handler";
import { findSessionUser } from "../src/modules/auth/auth.service";
import { routes } from "../src/routes";

after(() => db.$client.end());

test("bootstrap, sign in, and revoke sessions", async (t) => {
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
  const account = { id: user.id, email: user.email };
  assert.deepEqual(await findSessionUser(token), account);

  assert.equal((await logout(cookie, wrongOrigin)).status, 403);
  assert.deepEqual(await findSessionUser(token), account);
  await db.update(users).set({ active: false }).where(eq(users.id, user.id));
  assert.equal(await findSessionUser(token), null);
  await db.update(users).set({ active: true }).where(eq(users.id, user.id));
  await db.update(sessions).set({
    createdAt: sql`now() - interval '2 hours'`,
    expiresAt: sql`now() - interval '1 hour'`,
  }).where(eq(sessions.tokenHash, tokenHash));
  assert.equal(await findSessionUser(token), null);
  await db.update(sessions).set({ expiresAt: sql`now() + interval '1 hour'` }).where(eq(sessions.tokenHash, tokenHash));
  assert.deepEqual(await findSessionUser(token), account);

  const signedOut = await logout(cookie);
  assert.equal(signedOut.status, 204);
  assert.match(signedOut.headers.get("set-cookie") ?? "", /^ieee_zc_session=;/);
  assert.equal(await findSessionUser(token), null);
  assert.deepEqual(await db.select().from(sessions), []);

  for (let attempt = 1; attempt < 10; attempt++) {
    assert.equal((await login(badCredentials)).status, 401);
  }
  assert.equal((await login(credentials)).status, 429);
});
