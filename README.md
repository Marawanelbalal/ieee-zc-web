# IEEE Zewail City Web

Website, admin panel and internal management system for the IEEE Zewail City Student Branch.

## Local setup

Install Git, Node.js 22.12 or later with npm, and Docker Desktop (or Docker with Compose). Start Docker and run these commands from the repo root:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm ci
docker compose up -d --wait db
npm run dev
```

In Bash, use `[ -f .env ] || cp .env.example .env` for the first line. If PowerShell blocks `npm.ps1`, use `npm.cmd`.

- Public site: http://localhost:3000
- Internal app: http://localhost:5173
- API: http://localhost:4000/api/health/live and http://localhost:4000/api/health/ready

Both frontends proxy `/api` to Express in local development. Use relative `/api/...` URLs for browser requests. Readiness returns `503` if PostgreSQL is unavailable. Use `docker compose ps` to check the database. If port 5432 is already in use, change the host port in `docker-compose.yml` and the port in `DATABASE_URL` in `.env`.

The API applies pending migrations before it starts listening. If a migration fails, startup stops. Use `docker compose stop db` to stop PostgreSQL and keep the data in `pgdata`.

## First local account

With PostgreSQL running, create the first account from the repo root in PowerShell. Use a password of at least 12 characters.

```powershell
$email = Read-Host 'Account email'
$secret = Read-Host 'Password' -AsSecureString
$credential = [pscredential]::new($email, $secret)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
@{ email = $email; password = $credential.GetNetworkCredential().Password } |
  ConvertTo-Json -Compress | npm run auth:bootstrap -w @ieee-zc/api
```

The command applies pending migrations and refuses to create another account once one exists. It creates the sign-in account; role grants are separate.

`POST /api/auth/login` takes JSON with `email` and `password`. `POST /api/auth/logout` clears the session. Both require the `Origin` header to match `AUTH_ORIGIN` (defaults to `http://localhost:5173`). Change `AUTH_ORIGIN` in `.env` if the internal app uses a different origin.

## First local system administrator

To enable role assignment on a fresh local database, run the following in `psql` after bootstrapping your account. Replace the example email with that account's email. The statement should return one assignment ID; if it returns none, check the email and account status.

```sql
WITH target AS (
  SELECT id FROM users WHERE email = lower('admin@example.test') AND active
), admin_role AS (
  INSERT INTO roles (name) SELECT 'System administrator' FROM target RETURNING id
), admin_permission AS (
  INSERT INTO permissions (key) SELECT 'assignments.manage' FROM target RETURNING id
), role_permission AS (
  INSERT INTO role_permissions (role_id, permission_id)
  SELECT admin_role.id, admin_permission.id FROM admin_role CROSS JOIN admin_permission
  RETURNING role_id
)
INSERT INTO user_roles (user_id, role_id, scope_type)
SELECT target.id, role_permission.role_id, 'global' FROM target CROSS JOIN role_permission
RETURNING id;
```

This grants the selected account permission to manage assignments. For an existing catalog, a database operator should add the global grant to the selected account using the existing administrator role and permission. See [the API contract](docs/DESIGN.md#5-authentication-and-authorization-decided-once).

## Schema changes

Edit the feature schema under `apps/api/src/db/schema`, then run `npm run db:generate` and review the SQL under `apps/api/drizzle`. To apply without starting the API, run `npm run db:migrate`. Both paths use the same lock and Drizzle history. Commit the schema, SQL and Drizzle metadata together. Do not edit an applied migration; add a new one. Use a separate local database for branches with different migration histories. Run `npm run typecheck` and `npm run build` before opening a PR.

See [CONTRIBUTING.md](CONTRIBUTING.md) for module ownership. Read the [SRS](docs/SRS.md) for scope and the [Design](docs/DESIGN.md) for API and schema rules. The full [SRS PDF](docs/IEEE_ZC_SRS.pdf) and [Design PDF](docs/IEEE_ZC_Design.pdf) include the detailed reference and diagrams.
