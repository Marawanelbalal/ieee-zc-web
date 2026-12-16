import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { after, test } from "node:test";
import { inArray } from "drizzle-orm";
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

test("only system administrators can grant and revoke global and committee roles", async (t) => {
  assert.equal(process.env.IEEE_ZC_ASSIGNMENT_TEST, "1", "Use a fresh disposable local database for this check.");
  await applyMigrations();
  const [admin, member, inactive] = await db.insert(users).values([
    { email: "assignments-admin@example.test", passwordHash: "fixture" },
    { email: "assignments-member@example.test", passwordHash: "fixture" },
    { email: "assignments-inactive@example.test", passwordHash: "fixture", active: false },
  ]).returning();
  const [committee] = await db.insert(committees).values({ slug: "demo-assignments", name: "Demo committee" }).returning();
  const [adminRole, editorRole] = await db.insert(roles).values([{ name: "Demo administrator" }, { name: "Demo editor" }]).returning();
  const [manage, edit] = await db.insert(permissions).values([{ key: "assignments.manage" }, { key: "committees.edit" }]).returning();
  t.after(async () => {
    await db.delete(users).where(inArray(users.id, [admin.id, member.id, inactive.id]));
    await db.delete(committees).where(inArray(committees.id, [committee.id]));
    await db.delete(roles).where(inArray(roles.id, [adminRole.id, editorRole.id]));
    await db.delete(permissions).where(inArray(permissions.id, [manage.id, edit.id]));
  });
  await db.insert(rolePermissions).values([
    { roleId: adminRole.id, permissionId: manage.id },
    { roleId: editorRole.id, permissionId: edit.id },
  ]);
  await db.insert(userRoles).values([
    { userId: admin.id, roleId: adminRole.id, scopeType: "global" },
    { userId: member.id, roleId: adminRole.id, scopeType: "committee", committeeId: committee.id },
  ]);
  const newSession = async (userId: string) => {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await db.insert(sessions).values({ tokenHash, userId, expiresAt: new Date(Date.now() + 60_000) });
    return token;
  };
  const [adminToken, memberToken] = await Promise.all([newSession(admin.id), newSession(member.id)]);
  const app = express();
  app.use(express.json());
  app.use("/api", routes);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/api/admin/assignments`;
  const grant = (input: unknown, token = adminToken, origin = env.AUTH_ORIGIN) => fetch(url, {
    method: "POST",
    headers: { Origin: origin, Cookie: `ieee_zc_session=${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const revoke = (id: string, token = adminToken, origin = env.AUTH_ORIGIN) => fetch(`${url}/${id}`, {
    method: "DELETE", headers: { Origin: origin, Cookie: `ieee_zc_session=${token}` },
  });
  const expectError = async (request: Promise<Response>, status: number, code: string) => {
    const response = await request;
    assert.equal(response.status, status);
    assert.equal((await response.json()).error.code, code);
  };

  const global = { userId: member.id, roleId: editorRole.id, scopeType: "global" };
  const committeeGrant = { ...global, scopeType: "committee", committeeId: committee.id };
  const invalidOrigin = "https://different-origin.invalid";
  await expectError(grant(global, ""), 401, "INVALID_SESSION");
  await expectError(grant(global, memberToken), 403, "ASSIGNMENTS_FORBIDDEN");
  await expectError(grant(global, adminToken, invalidOrigin), 403, "INVALID_ORIGIN");
  await expectError(grant({ ...global, committeeId: committee.id }), 400, "INVALID_ASSIGNMENT");
  await expectError(grant({ ...global, scopeType: "committee" }), 400, "INVALID_ASSIGNMENT");
  await expectError(grant({ ...global, scopeType: "event" }), 400, "INVALID_ASSIGNMENT");
  await expectError(grant({ ...global, userId: "bad-id" }), 400, "INVALID_ASSIGNMENT");
  await expectError(grant({ ...global, userId: randomUUID() }), 404, "ACCOUNT_NOT_FOUND");
  await expectError(grant({ ...global, userId: inactive.id }), 409, "ACCOUNT_INACTIVE");
  await expectError(grant({ ...global, roleId: randomUUID() }), 404, "ROLE_NOT_FOUND");
  await expectError(grant({ ...committeeGrant, committeeId: randomUUID() }), 404, "COMMITTEE_NOT_FOUND");
  assert.equal(can(await findSessionActor(memberToken), edit.key, { type: "global" }), false);

  const responses = await Promise.all([grant(global), grant(global)]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
  const [globalAssignment, duplicate] = await Promise.all(
    responses.sort((a, b) => a.status - b.status).map((response) => response.json()),
  );
  assert.equal(duplicate.error.code, "ASSIGNMENT_EXISTS");
  assert.deepEqual(globalAssignment, { id: globalAssignment.id, ...global, committeeId: null });
  const created = await grant(committeeGrant);
  assert.equal(created.status, 201);
  const committeeAssignment = await created.json();
  assert.deepEqual(committeeAssignment, { id: committeeAssignment.id, ...committeeGrant });

  await expectError(revoke(globalAssignment.id, ""), 401, "INVALID_SESSION");
  await expectError(revoke(globalAssignment.id, memberToken), 403, "ASSIGNMENTS_FORBIDDEN");
  await expectError(revoke(globalAssignment.id, adminToken, invalidOrigin), 403, "INVALID_ORIGIN");
  await expectError(revoke("bad-id"), 400, "INVALID_ASSIGNMENT_ID");
  assert.ok(can(await findSessionActor(memberToken), edit.key, { type: "global" }));

  assert.equal((await revoke(globalAssignment.id)).status, 204);
  const committeeScope = { type: "committee", committeeId: committee.id } as const;
  const actor = await findSessionActor(memberToken);
  assert.equal(can(actor, edit.key, { type: "global" }), false);
  assert.ok(can(actor, edit.key, committeeScope));
  assert.equal((await revoke(committeeAssignment.id)).status, 204);
  assert.equal(can(await findSessionActor(memberToken), edit.key, committeeScope), false);
  await expectError(revoke(committeeAssignment.id), 404, "ASSIGNMENT_NOT_FOUND");
});
