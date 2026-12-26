# SolveDesk

A workspace for practising previous-year exam papers (GATE, JEE, UPSC and similar). Upload a paper's PDF, snip questions out of it, track each question's status, and keep solution notes, last-minute revision notes and formulas with LaTeX support.

## Stack

- Next.js 16 (App Router, webpack build), React 19, TypeScript
- PostgreSQL with Drizzle ORM (hosted on Supabase)
- Better Auth (email and password, admin plugin)
- TanStack Query on the client
- Cloudinary for private file storage
- Tailwind CSS 4 and shadcn-style components

## Getting started

Requirements: Node 22.18+, pnpm, a PostgreSQL database and a Cloudinary account.

```bash
pnpm install
cp .env.example .env.local   # then fill in the values
pnpm db:push                 # create or update tables in the database
pnpm dev
```

Then open http://localhost:3000 and sign up. New accounts get four starter papers.

### Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string. On Supabase use the transaction pooler (port 6543). |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Better Auth signing secret and base URL. |
| `NEXT_PUBLIC_APP_URL` | Public URL of the app. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Password reset emails. Optional in development, where the reset link is logged instead. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Uploaded PDFs and snipped images. |

### Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | TypeScript, no emit |
| `pnpm db:push` | Sync the schema to the database |
| `pnpm db:generate` | Generate a SQL migration from schema changes |
| `pnpm db:studio` | Drizzle Studio |

### Database notes

- The live database has been managed with `db:push`, not migrations, so it has no migrations table. Don't run `db:migrate` against it; the first migration would fail on tables that already exist. The files in `drizzle/` still describe the full schema for a fresh database.
- `drizzle-kit` 0.31.11 crashed while introspecting the Supabase database during `db:push`. If that happens, apply the relevant statements from the newest file in `drizzle/` by hand.
- The Postgres client sets `prepare: false` and `max_pipeline: 1`. Supabase's transaction pooler doesn't support prepared statements, and pipelined queries hang behind it.

### Admin accounts

Admins can see every user's papers (the "watcher" view). There's no UI to promote a user; set `role = 'admin'` on their row in the `user` table.

## How it fits together

```
src/
  proxy.ts            cookie check that redirects signed-out users (not a security boundary)
  app/api/v1/*        route handlers
  lib/auth-session.ts withAuth: verifies the session in the DB, applies the per-user rate limit
  services/           business logic; every read and write checks ownership (access.service.ts)
  repositories/       Drizzle queries
  db/schema.ts        tables
  hooks/              TanStack Query hooks used by pages and components
```

A request to `/api/v1/...` goes: `withErrorHandling` → `withAuth` (session, rate limit) → Zod validation → service (ownership check) → repository.

- **Auth.** The proxy only checks that a session cookie exists, so it can redirect quickly. Every API route verifies the session against the database through `withAuth`.
- **Ownership.** A user can only reach rows on papers they own; admins can reach all of them. Missing and not-yours both return 404.
- **Errors.** Database errors are never swallowed. They reach `withErrorHandling`, which maps constraint violations to 409/422 and everything else to 500.
- **Rate limiting.** A fixed window per user and per route, stored in the `rate_limits` table, so it holds across instances and deploys.
- **Files.** PDFs and snips are uploaded to Cloudinary as `authenticated` assets with no public URL. `/api/v1/papers/[id]/pdf` and `/api/v1/questions/[id]/snip` check ownership, then stream the file from a short-lived signed URL. PDFs are limited to 25 MB and snips to 5 MB.
- **Rendering.** Notes are rendered with react-markdown, remark-math, rehype-sanitize and rehype-katex. Raw HTML in notes is never rendered.
- **Client state.** Server data lives in TanStack Query. The selected question is kept in the URL (`?q=`).

## Known limitations

- There are no automated tests. `docs/qa-checklist.md` lists the manual checks to run before a release.
- Search is a plain `ILIKE` match, with no full-text index.
- Admin role assignment is manual (see above).
