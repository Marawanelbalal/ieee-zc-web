import { sql } from "drizzle-orm";
import { check, pgTable, primaryKey, text, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { committees } from "./committees";

export const roles = pgTable("roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
});

export const permissions = pgTable("permissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  key: text("key").notNull().unique(),
});

export const rolePermissions = pgTable("role_permissions", {
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  permissionId: uuid("permission_id").notNull().references(() => permissions.id, { onDelete: "cascade" }),
}, (table) => [
  primaryKey({ columns: [table.roleId, table.permissionId] }),
]);

export const userRoles = pgTable("user_roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  scopeType: text("scope_type", { enum: ["global", "committee"] }).notNull(),
  committeeId: uuid("committee_id").references(() => committees.id),
}, (table) => [
  check("user_roles_scope_shape", sql`
    (${table.scopeType} = 'global' and ${table.committeeId} is null)
    or (${table.scopeType} = 'committee' and ${table.committeeId} is not null)
  `),
  unique("user_roles_scope_unique").on(table.userId, table.roleId, table.scopeType, table.committeeId).nullsNotDistinct(),
]);
