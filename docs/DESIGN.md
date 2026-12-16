# Software Design Document

IEEE Zewail City Student Branch Web Platform. This is the implementation baseline for the [SRS](SRS.md). See the [full Design PDF](IEEE_ZC_Design.pdf) for the detailed UML, Chen ERDs and data dictionary. The foundation includes app entry points, health routes, Drizzle and the base committees migration.

## 1. Design goals
| Goal | Design response |
|---|---|
| Maintainable by juniors, yearly turnover | Few moving parts, feature folders, small PRs, written rules |
| Safe by default | One auth scheme, server-side permission checks, validation at the boundary, parameterized queries |
| Content editable without a developer | Content is data in the database, edited through the admin panel |
| Shippable in phases | Public site and admin first; internal system last |

## 2. Architecture

```
            Browser
   ┌───────────┴────────────┐
   │                        │
 apps/web                apps/internal
 Next.js                 Vite + React
 public site             admin + work areas
 (SEO, server-rendered)  (logged-in only)
   │                        │
   └───────────┬────────────┘
               │  HTTP + session cookie
            apps/api
            Express
        routes → services → db
               │
           PostgreSQL
```

- **apps/web:** public pages. Reads data from the API. Needs search-engine visibility (FR-06), so it uses Next.
- **apps/internal:** one React app for everything behind login. The admin panel, the committee workspaces and the chairman overview are route areas inside it, not separate apps. No SEO need, so no Next.
- **apps/api:** the only thing that talks to the database.
- **packages/shared:** Zod schemas and types shared by all three apps, so request shapes cannot drift apart.

### 2.1 Technology
| Part | Choice | Note |
|---|---|---|
| Monorepo | npm workspaces | |
| Public site | Next.js, React, TypeScript | |
| Internal app | Vite, React, TypeScript | |
| API | Express 5, TypeScript | |
| Database | PostgreSQL 17 | |
| Data access | Drizzle ORM | Commit generated migrations. Startup and `npm run db:migrate` use the same journal. |
| Validation | Zod | In `packages/shared` |
| Local services | Docker Compose (Postgres only) | |
| Deployment | Deferred | Confirm with IT before release |

## 3. Repository layout
```
apps/
  web/        Next.js public site
  internal/   Vite React app
  api/        Express API
packages/
  shared/     Zod schemas, types
docs/         SRS, design, decisions
```

API code is organized by feature, not by layer:
```
apps/api/src/
  routes.ts
  modules/
    events/     events.routes.ts, events.service.ts
    auth/
    ...
  middleware/
  db/
```

## 4. API layering rules
1. **Routes handle HTTP only.** Parse and validate input, call a service, return the result.
2. **Services hold business logic and permission checks.**
3. **Only services touch the database.**
4. **All input is validated** with a Zod schema from `packages/shared`.
5. Services throw `AppError(status, code, message)`. The shared handler returns `{ error: { code, message, fields? } }`.
6. IDs in API paths are UUIDs. Public event pages use stable slugs. Public list filters combine with AND; use stable sorting with an ID tie-breaker.

## 5. Authentication and authorization (decided once)

**Authentication**
- Individual accounts. Passwords hashed with argon2id.
- PostgreSQL stores the hash and expiry of each session token. The browser holds the token in an HttpOnly, SameSite=Lax cookie with Secure enabled for HTTPS. Logging out deletes the session row. Check expiry and account state on each lookup.
- Use a same-origin API path or a configured credentialed origin. Production routing remains open.
- State-changing requests are protected against CSRF.
- Login is rate limited.

**Authorization**
```
roles            id, name
permissions      id, key                        e.g. content.publish, tasks.assign
role_permissions role_id, permission_id
user_roles       user_id, role_id, scope_type, committee_id?, event_id?, project_id?
```
- A check constraint requires exactly the FK for the selected scope. Global has none. Use `NULLS NOT DISTINCT` uniqueness across user, role, scope type and scope columns. The current schema supports global and committee grants. Add the event scope after `events` exists and the project scope in M3.
- Resolve scope from stored relationships. Services call `can(actor, action, scope)` on every protected request. A series grant does not grant access to registrants of its editions.
- A global grant covers its action across committees. A committee grant covers the action only for that committee and cannot authorize a global operation.
- Assign permissions as data. A committee name never grants access by itself.
- `GET /api/auth/me` returns `{ user: { id, email }, grants: [{ action, scope }] }` for a valid session and `401 INVALID_SESSION` otherwise. The scope is `{ type: "global" }` or `{ type: "committee", committeeId }`. Grants represent effective permissions and are read from PostgreSQL on each session lookup.
- `POST /api/admin/assignments` takes `{ userId, roleId, scopeType, committeeId? }` and returns the assignment with `201`. `scopeType` is `global` (omit `committeeId` or send `null`) or `committee` (send the committee UUID). The account must be active. A duplicate grant returns `409`.
- `DELETE /api/admin/assignments/:assignmentId` returns `204` on revocation or `404` if the assignment does not exist. Both writes require a valid session, the configured `Origin`, and the global `assignments.manage` permission. Revocation affects the next permission lookup for the same session.

## 6. Data model (main entities)

| Area | Entities |
|---|---|
| Identity | `users`, `sessions`, `roles`, `permissions`, `role_permissions`, `user_roles` |
| Organization | `people`, `terms`, `committees`, `board_memberships`, `history_milestones` |
| Events | `events`, `event_media`, `registration_forms`, `registration_fields`, `registrations` |
| Courses | `courses`, `course_links` |
| Opportunities | `opportunities`, `opportunity_categories`, `majors`, `opportunity_majors`, `excel_templates`; M2 adds `import_batches` and `import_rows` |
| Site content | `pages`, `page_sections`, `content_drafts`, `navigation_items`, `contact_links`, `announcements`, `media`, `site_settings`, `project_types` |
| Audit | `audit_log` |
| M3 work | `committee_members`, `projects`, `project_committees`, `milestones`, `deliverables`, `tasks`, `task_files`, `task_submissions`, `submission_files`, `submission_reviews`, `task_comments` |
| M4 handover | `notifications`, `activity_events` |

Design notes:
- **`people` is separate from `users`.** Past board members appear in the history without needing a login.
- **Courses:** require positive duration when supplied. A partial unique index on `course_links.course_id` for YouTube rows limits an item to one recording; Drive rows are repeatable.
- **Opportunities:** check the opening date against the deadline. Derive availability in the branch timezone; an authorized status override takes precedence. A partial unique index allows at most one active Excel template.
- **Projects:** a deliverable references a participating project/committee pair. Its optional milestone must belong to the same project. Tasks derive scope from their deliverable. Store reference uploads separately from submission files.
- Content tables carry `created_by`, `updated_by` and timestamps.
- Links are validated as `http` or `https` only. Course resources require HTTPS and the appropriate provider.
- The base `committees` migration adds timestamps and publication state. Add creator and editor references after the accounts table exists.

### 6.1 Event rows and constraints

| Kind | `is_series` | `parent_id` | `edition_year` |
|---|---|---|---|
| Series | `true` | null | null |
| Edition | `false` | Series ID | Required |
| Standalone | `false` | null | null |

- Enforce these shapes with a check. Use `UNIQUE (parent_id, edition_year)` to prevent two editions in the same year. Use `UNIQUE (id, is_series)` as the target of a self-FK from `(parent_id, parent_is_series)`, with `parent_is_series` generated as `true`. A non-null parent must be a series. Restrict deletion of a referenced parent.
- Set kind and parent at creation. Use a unique stable `slug`. A published dated event requires a start. An end needs a start and cannot precede it. Series require disabled registration. External mode requires a URL; other modes keep it null.
- Dated lists exclude series rows. A series detail lists its published editions. An edition is visible only while both it and its parent are published. Hide editions when a series is unpublished without overwriting their saved states.
- Use `event_id` for media and registration forms. Enforce one form per event and positive capacity when set. Under the event lock, reject forms on series and require a form before publishing built-in registration. Enforce unique field keys per form. Freeze field definitions after the first submission.

### 6.2 Startup migrations

Before opening its port, the API holds a PostgreSQL advisory lock on a dedicated connection and compares the applied Drizzle history with the journal. Drizzle runs pending SQL transactionally and records it in the same transaction. An SQL error or history mismatch stops startup. Keep migration files append-only; do not put transaction commands in them. A fresh database replays the journal from the beginning.

## 7. Key workflows

### 7.1 Publishing content
1. An editor saves a working draft. The live page stays unchanged.
2. The API checks publish permission and validates the reviewed revision under lock. It commits the live values and audit row together. A stale revision returns `409`.
3. The API invalidates affected public pages after commit.
4. Visitors see the update.

### 7.2 Excel import
1. Admin downloads the template and uploads an `.xlsx` file.
2. The API checks size and type, parses it and validates every row.
3. Results are saved as an `import_batch` with per-row errors. Nothing is public yet.
4. The admin reviews the preview and confirms.
5. Valid rows are saved as drafts or published. The admin sees the outcome for every row. An authorized confirmation retry returns the saved summary without applying the batch again.

### 7.3 Event registration
1. The admin defines form fields, a deadline and a capacity.
2. In one `READ COMMITTED` transaction, take a shared lock on the series parent if present, then lock the event with `FOR UPDATE`. Check publication, mode and deadline, read the current form, count submissions and validate answers. Insert if open and return confirmation after commit. Changes that affect availability use the same lock order.
3. Registrant read and export require the matching permission for the exact event. Use fake data until the intake policy is confirmed.

## 8. Public routes and internal areas

**Public:** `/`, `/about`, `/events`, `/events/[slug]`, `/courses`, `/opportunities`, `/opportunities/[id]`, `/contact`

| Module | Key M1 API routes |
|---|---|
| Platform | `GET /api/health/live`, `GET /api/health/ready`, sign-in and sign-out, current account, committee and scoped grant management |
| Events | `GET /api/events`, `GET /api/events/:eventId`, `GET /api/events/by-slug/:slug`, `GET /api/events/:eventId/registration-form`, `POST /api/events/:eventId/registrations`; event editing, form setup and registrant list/export under `/api/admin/events` |
| Site CMS | `GET /api/pages/:key`, `GET /api/site`, `PUT /api/admin/pages/:key/draft`, `GET /api/admin/pages/:key/preview`, `POST /api/admin/pages/:key/publish`; admin site settings and media |
| Courses | `GET /api/courses`, `GET /api/courses/:courseId`; editing, publishing, resource links and archive under `/api/admin/courses` |

**Internal (one app):**
```
/work                         my tasks
/work/:committeeSlug          committee workspace
/projects/...                 project creation and tracking
/overview                     chairman and vice chairman
/admin/content/...            events, courses, history, banners, opportunities
/admin/system/...             accounts, roles, settings
```
Navigation is built from the user's permissions. Committee slugs are labels stored in the database. Access never depends on a slug's name.

## 9. Security checklist
- Parameterized queries only. No SQL built from strings.
- Zod validation on every input.
- Server-side permission check on every protected endpoint.
- Uploads: allow-listed types, size limits, random file names, private files outside the public folder.
- Spreadsheet exports escape cells starting with `=`, `+`, `-`, `@`.
- Secrets in `.env` only, never in git.
- No stack traces or raw error text sent to clients.

## 10. Decisions
| Decision | Why |
|---|---|
| One internal app, not two | Same users, login and API. RBAC controls what each person sees |
| Drizzle over Prisma | No generate step in Docker builds |
| Roles as data | One person can hold several roles, and permissions must be configurable |
| Video by link, not upload | Avoids storage and bandwidth problems |
| Phases | Public site, admin and events come first |

## 11. Implementation checks and open decisions

- Verify a fresh migration, invalid event parents and duplicate edition years, hidden editions under an unpublished series, the last registration spot, and denied cross-event access.
- M1 image uploads use a Docker volume with PostgreSQL metadata. Decide where production backups run and how to restore the database and files together.
- Before real registration, confirm guest access, allowed fields, duplicate rules, retention and export access. Before enabling CMS publication, confirm which content requires separate approval and who can delete it.
- Confirm M2 import matching and limits, M3 committee review rules, and M4 reminder cadence and recovery targets before those features go live.
