# Agent Project Brief

## Project

AI Social SaaS: local MVP for AI-powered social media automation, moving toward production-ready multi-tenant SaaS.

## Current Architecture

```text
Next.js frontend -> Clerk-protected Next.js API proxy -> n8n webhooks -> MySQL -> Docker Compose
```

The current system is local-MVP first. Production docs describe the target unless explicitly marked current.

## Stack

- Frontend: Next.js 16, React 19, TypeScript, Tailwind
- Auth: Clerk
- Automation/API: n8n webhooks behind a Next.js API proxy
- Database: MySQL 8.4
- AI provider: 9router using `NINEROUTER_*` environment variables
- Local runtime: Docker Compose

## Actual Current State

- Frontend calls `/api/n8n/[endpoint]` through `apps/web/src/lib/n8n-client.ts`.
- Next.js protects app/API routes with Clerk middleware.
- Next.js derives `user_id` from Clerk `auth()` and forwards it to n8n payloads.
- Next.js forwards `X-Internal-Auth` using `N8N_INTERNAL_API_SECRET`.
- Server-only n8n webhook URLs are configured as `N8N_*_WEBHOOK_URL`.
- Actual base database schema is in `docker/mysql/init/001_init.sql`.
- Current database tables: `customers`, `brand_profiles`, `posts`, `workflow_logs`.
- Draft Phase 5A migration exists at `docker/mysql/migrations/005_phase5a_user_id.sql` but has not been applied/backfilled.
- n8n workflows still need to validate `X-Internal-Auth` and scope SQL by trusted `user_id`.
- `customers.email` is still globally unique until the final verified migration step.
- No `api_keys` table is implemented yet.
- No production deployment is implemented yet.
- Real social platform publishing is not implemented yet.

## Canonical Docs

Read these first, in order:

1. `README.md` - overview and documentation index
2. `docs/16-CURRENT-STATE.md` - canonical current state
3. `docs/12-ROADMAP.md` - canonical implementation order
4. `docs/06-DATABASE-SCHEMA.md` - current schema vs target schema
5. `docs/08-FRONTEND-SPEC.md` - current frontend vs Phase 5A target
6. `docs/09-BACKEND-CONTRACT.md` - current n8n contract vs Phase 5A target
7. `docs/22-PHASE-5A-IMPLEMENTATION-PLAN.md` - Phase 5A implementation status and remaining work

Implementation source checks:
- `apps/web/src/lib/n8n-client.ts`
- `apps/web/src/app/api/n8n/[endpoint]/route.ts`
- `apps/web/src/lib/server/n8n-proxy.ts`
- `apps/web/src/middleware.ts`
- `docker/mysql/init/001_init.sql`
- `docker/mysql/migrations/005_phase5a_user_id.sql`
- `n8n/workflows/README.md`
- `docker-compose.yml`
- root `package.json`

## Current Priority

Continue Phase 5A Security Foundation.

Next work should complete the n8n/database side of tenant isolation:

1. Apply/backfill `docker/mysql/migrations/005_phase5a_user_id.sql` with an approved real Clerk test user id.
2. Update/import n8n workflows to validate `X-Internal-Auth`.
3. Require trusted `user_id` from the Next.js proxy in n8n workflows.
4. Scope all tenant reads/writes/updates by `user_id`.
5. Verify tenant isolation with at least two Clerk users.
6. Tighten `user_id` to `NOT NULL` and change email uniqueness only after verification.

## Target Production Direction

Target architecture:

```text
Vercel frontend -> protected server API -> Fly.io n8n -> Railway MySQL -> Upstash Redis
```

Target production capabilities:
- Authenticated users
- Tenant-isolated customer/brand/post data
- Internal API protection for n8n
- Production hosting
- Monitoring and backups

## Agent Rules For This Repo

- Treat current docs as intentionally split between current and target state.
- Do not assume target docs are implemented until code/schema confirm it.
- Do not delete files or reset data without explicit user approval.
- Do not apply database migrations, reset volumes, or rewrite n8n workflows without explicit approval.
- For docs changes, sync related roadmap/current-state/schema/frontend/backend docs together.
- Keep changes scoped and avoid unrelated refactors.
- Be careful with `.env`; it may contain secrets and should not be committed.