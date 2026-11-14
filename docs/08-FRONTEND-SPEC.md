# 08 - Frontend Specification

This document separates the current local frontend from the target production frontend.

## Current Frontend

**Location:** `apps/web`

**Stack:**
- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS
- shadcn-style UI components

**Current request flow:**

```text
Browser -> apps/web/src/lib/n8n-client.ts -> /api/n8n/[endpoint] -> n8n webhook -> MySQL
```

The frontend no longer calls `NEXT_PUBLIC_N8N_*` webhook URLs directly. `apps/web/src/lib/n8n-client.ts` keeps client-side payload validation, then posts to the protected local API proxy.

## Current Routes

Main implemented app routes:
- `/` - dashboard overview
- `/customers` - customer management
- `/brand-profiles` - brand profile management
- `/posts` - post list and post management
- `/post-creator` - AI-assisted post creation
- `/test` - integration/test UI

## Current Capabilities

Implemented local MVP capabilities:
- Customer CRUD through n8n webhooks
- Brand profile management
- Post creation and update
- AI post generation through n8n workflow
- Scheduling/review workflow UI
- Basic dashboard and management screens

## Current Limitations

Remaining security gaps:
- n8n workflows still need to validate `X-Internal-Auth`.
- n8n SQL queries still need trusted `user_id` filters.
- The database migration still needs to be applied/backfilled and later tightened.
- Tenant isolation still needs two-user verification.
- `NEXT_PUBLIC_N8N_*` should stay unused; use server-only `N8N_*_WEBHOOK_URL` variables.

## Target Phase 5A Frontend

Phase 5A should introduce the security boundary required before production deployment.

Target request flow:

```text
Browser -> Next.js server route -> protected n8n webhook -> MySQL
```

Target behavior:
- Clerk authentication is wired in.
- Sign-in/sign-up routes exist.
- Application routes are protected with middleware.
- Protected workflow calls are behind `apps/web/src/app/api/n8n/[endpoint]/route.ts`.
- Derive `user_id` from server-side auth, not from client payloads.
- Forward internal auth from Next.js server routes to n8n.
- Stop trusting browser-provided tenant identifiers.

## Target Environment Variables

Current local variables may include browser-visible n8n webhook URLs.

For Phase 5A, split variables by trust boundary:

Browser-safe:
- Clerk publishable key
- Public app URLs if needed

Server-only:
- Clerk secret key
- Internal n8n base URL
- Internal n8n auth secret/API key
- Database/admin credentials if ever needed by server code

Do not expose internal n8n secrets through `NEXT_PUBLIC_*` variables.

## Target API Pattern

Recommended protected pattern:

```text
Client component/page
  -> fetch('/api/...')
  -> Next.js route verifies Clerk session
  -> route attaches trusted user_id and internal auth
  -> n8n validates internal auth
  -> n8n queries by user_id
```

Implemented interim endpoint pattern:
- Frontend calls `/api/n8n/create-customer`, `/api/n8n/list-posts`, etc.
- The endpoint allowlist lives in `apps/web/src/lib/server/n8n-proxy.ts`.
- More REST-shaped routes can be added later if needed, but are not required for Phase 5A isolation.

## Migration Notes

Do not change frontend payloads to require `user_id` until the database and n8n workflows are updated together.

Safe migration order:
1. Done: add auth provider and protected routes.
2. Done: add server API proxy and move frontend calls from direct n8n URLs.
3. Drafted: add database `user_id` columns and indexes.
4. Next: update n8n workflows to require trusted `user_id`.
5. Next: apply/backfill migration and verify one user cannot access another user's data.

## Frontend Verification Checklist

Before considering Phase 5A complete:
- Logged-out users cannot access app pages.
- Logged-in users can complete the existing local MVP flows.
- Browser network tab does not expose internal n8n secrets.
- Protected requests fail without a valid session.
- Requests do not accept client-supplied `user_id` as trusted identity.
- Customer, brand profile, and post data are isolated by authenticated user.
