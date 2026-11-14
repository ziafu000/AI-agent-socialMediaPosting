# Handoff

## Read This First

This repo is a local MVP moving into Phase 5A Security Foundation. Keep context small: read this file, then only open the files listed under "Next Session Files".

## Current State

```text
Browser -> Clerk-protected Next.js API proxy -> n8n webhooks -> MySQL
```

Done in app/config layer:
- Clerk dependency, provider, sign-in/sign-up routes, and middleware are wired in.
- Browser calls now go through `/api/n8n/[endpoint]`, not direct public n8n webhook URLs.
- Next.js API route derives trusted `user_id` from Clerk `auth()`.
- Next.js server proxy forwards `user_id` and `X-Internal-Auth` to n8n.
- Server-only `N8N_*_WEBHOOK_URL` env names replaced public `NEXT_PUBLIC_N8N_*` webhook usage.
- `N8N_INTERNAL_API_SECRET` is added to config/docker-compose.
- Draft migration exists: `docker/mysql/migrations/005_phase5a_user_id.sql`.

Still not complete:
- The migration has not been applied/backfilled.
- n8n workflows do not yet validate `X-Internal-Auth`.
- n8n SQL queries are not yet scoped by trusted `user_id`.
- `customers.email` is still globally unique.
- Tenant isolation has not been verified with two Clerk users.

## Next Milestone

Finish Phase 5A n8n/database tenant isolation.

Recommended order:
1. Confirm a real Clerk test user id for local backfill.
2. Apply/backfill `docker/mysql/migrations/005_phase5a_user_id.sql` only after approval.
3. Update/import n8n workflows to reject missing/invalid `X-Internal-Auth`.
4. Update every tenant-scoped SQL query to require `user_id`.
5. Run existing flows after login.
6. Verify two-user isolation.
7. Only then tighten `user_id NOT NULL` and customer email uniqueness.

## Next Session Files

Read in this order:
1. `docs/AGENT_PROJECT_BRIEF.md`
2. `docs/22-PHASE-5A-IMPLEMENTATION-PLAN.md`
3. `docs/16-CURRENT-STATE.md`
4. `docs/12-ROADMAP.md`
5. `apps/web/src/app/api/n8n/[endpoint]/route.ts`
6. `apps/web/src/lib/server/n8n-proxy.ts`
7. `apps/web/src/lib/n8n-client.ts`
8. `docker/mysql/migrations/005_phase5a_user_id.sql`
9. `n8n/workflows/local-active-workflows.json`

## Safety Rules

- Do not delete files, reset git, reset Docker volumes, or run destructive SQL without explicit approval.
- Do not trust client-supplied `user_id`.
- Do not expose n8n webhook URLs or internal secrets through `NEXT_PUBLIC_*`.
- Sync docs after each approved real implementation step.