# Sajowasadeco Inventory System (MVP)

A simple, secure inventory system for **Sajowasadeco**: track items, stock across locations, every stock movement, and reports.

## How it works

Inventory is a **ledger**. Stock is never edited directly; every change is recorded as a **movement**:

| Movement | When | Effect |
|---|---|---|
| **Stock In** | Purchase, customer return, opening balance | `+` quantity |
| **Stock Out** | Sale, internal use, damaged, expired | `−` quantity |
| **Transfer** | Moving goods between locations | `−` at source, `+` at destination |
| **Adjustment** | Physical count differs from system (admin only) | `±` difference |

`Current stock = sum of all movements`. The `stock_levels` table caches the current number and is updated in the **same database transaction** as the movement. A DB constraint makes negative stock impossible, so two people can't sell the last unit at the same time.

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React + Vite, TypeScript, shadcn/ui, Tailwind CSS, React Hook Form + Zod, Context API (auth), TanStack Query, React Router |
| Backend | Express 5, TypeScript, Drizzle ORM, **PostgreSQL**, **Zod** (validation), **JWT in httpOnly cookie**, **bcrypt**, **pino** (logging) |
| Infra | Docker Compose (Postgres), pnpm workspaces |

## Getting started

Requirements: Node 20+, pnpm, Docker Desktop.

```bash
pnpm install
pnpm db:up                       # start Postgres in Docker (port 5440)
cp server/.env.example server/.env   # then set a strong JWT_SECRET
pnpm db:setup                    # tables + admin account + starter data
# optional, for demos only: ~60 days of sample sales/restocks/transfers
pnpm --filter server db:seed:data --with-activity
pnpm dev                         # API on :4000, web on :5173
```

Open http://localhost:5173 and log in as the administrator:

- **Email:** `SEED_ADMIN_EMAIL` in `server/.env` (default `admin@sajowasadeco.com`)
- **Password:** `SEED_ADMIN_PASSWORD` in `server/.env` (8+ characters, upper, lower and a number)

The seeder creates **only the admin**. The admin then creates everyone else from **Setup → Users**:

1. Log in as admin and change the password (user menu → Change password)
2. Go to **Setup → Users → New user**
3. Choose the role: **Staff** (records stock movements) or **Viewer** (read-only)
4. Give the person their email and temporary password; they can change it after logging in

Administrator accounts can't be demoted or disabled from the UI, so the business can't be locked out.

Branding (business name and tagline) lives in `client/src/lib/config.ts`.

Useful scripts (run in `server/`): `pnpm db:generate` (new migration after editing `schema.ts`), `pnpm db:studio` (browse the DB).

## Seed data & deployment

| Command (in `server/`) | What it does |
|---|---|
| `pnpm db:migrate` | Creates / updates tables |
| `pnpm db:seed` | Creates the **admin** account from `SEED_ADMIN_*` |
| `pnpm db:seed:data` | Loads categories, locations, suppliers, items and **opening stock** from `src/db/seed-data.ts` |
| `pnpm db:seed:data --with-activity` | Also generates ~60 days of sample history (demo deployments only) |
| `pnpm db:setup` | All of the above except activity: migrate → admin → data |
| `pnpm db:setup:prod` | Same, using the compiled build (`pnpm build` first; no dev tools needed) |

**Safe on every deploy:** records are matched by name / SKU and only missing ones are added. Opening stock is applied only to newly created items, so redeploying never doubles stock. Sample activity only runs on a database where no stock has gone out yet.

**Using real company data:** edit `server/src/db/seed-data.ts` and replace the sample categories, locations, suppliers and items with Sajowasadeco's own. Items refer to categories, suppliers and locations by name. The seeder checks the file for typos (unknown category, duplicate SKU, etc.) before writing anything.

Typical deploy: `pnpm install && pnpm build && pnpm --filter server db:setup:prod && pnpm --filter server start`

## Roles

| Role       | Can do                                                                  |
|---------- |---|
| **Admin**  | Everything: users, items, categories, locations, suppliers, adjustments |
| **Staff**  | Record Stock In / Out / Transfers; view everything                      |
| **Viewer** | Read-only: items, movements, reports                                    |

## Security measures

- **Authentication:** JWT stored in an `httpOnly`, `SameSite=strict`, `Secure` (prod) cookie, so JS can't read it (XSS-safe) and other sites can't use it (CSRF-safe). The user is re-checked on each request, so disabling an account takes effect immediately.
- **Passwords:** bcrypt (cost 12), with a strength policy. Login responses are timing-safe to prevent user enumeration.
- **Rate limiting:** 500 requests / 15 min per IP on the API; **10 failed logins / 15 min** per IP+email.
- **CSRF defence-in-depth:** mutating requests must be `application/json`, plus a CORS allowlist (`CORS_ORIGINS`).
- **Helmet:** secure headers (CSP, HSTS, X-Frame-Options, no-sniff); `x-powered-by` is hidden.
- **Input validation:** every body, query, and param goes through Zod; unknown fields are stripped; LIKE wildcards are escaped.
- **SQL injection:** prevented by Drizzle's parameterized queries.
- **Request limits:** 100 kb body limit, request and header timeouts, DB statement timeout.
- **Authorization:** role checks on the server for every write; the UI hiding things is only for convenience.
- **Audit trail:** movements are append-only (no edit or delete) and record who, when, and why. Items are deactivated, never deleted.
- **Errors:** no stack traces in production; DB errors are mapped to friendly messages.
- **Secrets:** env is validated at boot (the app refuses a weak `JWT_SECRET`); logs redact cookies and auth headers.
- **CSV export:** guarded against spreadsheet formula injection.

### Production checklist
- `NODE_ENV=production`, a long random `JWT_SECRET`, and real `CORS_ORIGINS`
- Serve over **HTTPS**, behind a reverse proxy (nginx/Caddy) with `TRUST_PROXY=1`
- Use a managed Postgres with automated **backups**
- Serve `client/dist` from the same domain as `/api` (keeps cookies first-party)

## Roadmap (Phase 2 ideas)
Purchase orders with approval, barcode/QR scanning, batch and expiry tracking, Excel/PDF reports, email alerts for low stock, audit log for master-data edits, multi-company, POS or accounting integration, and Redis-backed rate limiting when running multiple servers.

## Project structure
```
server/src
  config/env.ts           validated environment
  db/schema.ts            tables (users, items, locations, stock_levels, stock_movements, ...)
  middleware/             auth + roles, rate limits, validation, error handler
  modules/                routes per feature; movements.service.ts holds the stock logic
client/src
  context/AuthContext.tsx session state (Context API)
  hooks/queries.ts        all TanStack Query hooks
  pages/                  screens
  components/             layout, shared UI, shadcn components (ui/)
```
