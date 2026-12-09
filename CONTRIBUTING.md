# Contributing

1. Pick the issue assigned to you. One assignee per issue.
2. Branch from `main`: `git switch -c <issue-number>-short-name`
3. Keep the PR small and about one issue. Put `Closes #<number>` in the description.
4. Run the app locally and check the issue's acceptance check before asking for review.
5. Open a PR and get one approval before merging into `main`.

## First-week ownership

Use the [SRS](docs/SRS.md) for scope and the [Design](docs/DESIGN.md) for implementation rules. Bring proposed changes to the team before changing a shared contract.

| Owner | Owns | First-week issues, in order |
|---|---|---|
| Marawan | Platform, accounts, permissions, committees, and shared app and API setup | Sign-in and sign-out; scoped permissions; committee directory |
| Mohammed | Events and registration: public pages, admin screens, API and tables | Browse events; edit and publish events; configure forms; submit and view registrations |
| Omar | Site CMS: pages, sections, navigation, contacts, banners, and shared media | Read pages and save drafts; preview and publish pages; edit site-wide content; upload and reuse images |
| Manar | Courses and workshops: public pages, admin screens, API and tables | Browse learning items; edit and publish; manage resource links; unpublish and archive |

- Module owners edit their own schemas, routes, services, screens and shared Zod contracts. Events and courses reference Platform's committees and reuse CMS media through the shared contract. Their owners keep control of feature-specific edits and publication.
- Feature work can run in parallel once the foundation merges. Marawan adds event-scoped grants after Mohammed's `events` table exists. Merge protected feature routes only after their permission checks work.
- Implement the database part first, then the basic functions in the route and service. Wire the relevant screens. Aim for two routes per issue and list a concrete acceptance check in the PR.
- Group related schema changes in a reviewed migration. There is no migration quota. Rebase against the latest Drizzle journal before merging, apply the migrations to a fresh local database, and use fake data to verify the routes.

## API structure

API structure (`apps/api/src`), one folder per feature:
```
routes.ts                  mounts every feature router
modules/<feature>/
  <feature>.routes.ts      URLs, middleware, validation
  <feature>.service.ts     business rules and Drizzle queries
middleware/                auth, validate, error handler
db/                        Drizzle schema and client
```

API rules:
- Routes handle HTTP only. Business logic and permission checks live in services.
- Only services touch the database.
- Validate all input with the Zod schemas in `packages/shared`.
- Public reads: `GET /api/<feature>`. Admin writes: `/api/admin/<feature>`.
- Services throw `AppError(status, code, message)`. One handler formats it.
- A new feature gets a new folder. Coordinate `routes.ts` and other shared entry-point changes with Marawan.

Never commit secrets, real names or student IDs. Use `.env` locally (it is git-ignored).
