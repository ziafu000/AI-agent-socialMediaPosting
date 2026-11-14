# 22 - Phase 5A Implementation Plan

This plan is based on the actual local MVP implementation verified in:

- `apps/web/src/lib/n8n-client.ts`
- `docker/mysql/init/001_init.sql`
- `n8n/workflows/README.md`
- `docker-compose.yml`
- root `package.json`
- `apps/web/package.json`

## Implementation Status - 2026-07-08

Done in app/config layer:

- Added `docker/mysql/migrations/005_phase5a_user_id.sql` as a safe nullable `user_id` migration draft.
- Added Clerk dependency, provider, middleware, sign-in route, and sign-up route.
- Added protected `apps/web/src/app/api/n8n/[endpoint]/route.ts`.
- Added server-only n8n proxy helper with endpoint allowlist and `X-Internal-Auth` forwarding.
- Switched `apps/web/src/lib/n8n-client.ts` from direct `NEXT_PUBLIC_N8N_*` webhooks to `/api/n8n/[endpoint]`.
- Updated `.env.local.example` and `docker-compose.yml` for server-only n8n webhook URLs and `N8N_INTERNAL_API_SECRET`.

Still required before Phase 5A can be considered complete:

- Apply and backfill the migration with a real Clerk test user id.
- Update/import n8n workflows to validate `X-Internal-Auth` and require trusted `user_id`.
- Scope every tenant read/write/update SQL query by `user_id`.
- Verify isolation with at least two Clerk users.
- Tighten `user_id` to `NOT NULL` and change customer email uniqueness only after verification.
## Goal

Add the Phase 5A security boundary:

```text
Browser -> Clerk-protected Next.js API routes -> internally-authenticated n8n webhooks -> MySQL
```

Phase 5A is complete only when authenticated users can access only their own customers, brand profiles, and posts.

## Current Verified Gaps

- Browser code has been moved to `/api/n8n/[endpoint]`; direct public n8n calls are no longer used by `apps/web/src/lib/n8n-client.ts`.
- `customers`, `brand_profiles`, and `posts` do not have applied/backfilled `user_id` yet; migration draft exists.
- `customers.email` is still globally unique until the final verified migration step.
- Clerk dependency and middleware exist in `apps/web`.
- `docker-compose.yml` defines `N8N_INTERNAL_API_SECRET` for n8n.
- n8n workflows still need internal auth checks and SQL filters by trusted `user_id`.

## Trust Boundary

Use Clerk as the source of user identity.

- Browser never supplies trusted `user_id`.
- Next.js API routes call `auth()` server-side and derive `userId`.
- Next.js forwards `user_id` to n8n only after session validation.
- Next.js sends internal auth in a server-only header.
- n8n rejects requests when internal auth is missing or invalid.
- n8n SQL queries always filter tenant-scoped reads and writes by `user_id`.

Recommended internal header:

```text
X-Internal-Auth: <N8N_INTERNAL_API_SECRET>
```

Do not expose this secret through `NEXT_PUBLIC_*`.

## Database Migration Design

Do not reset volumes or delete data.

Create a new migration file instead of relying only on `001_init.sql` for existing data. Suggested path:

```text
docker/mysql/migrations/005_phase5a_user_id.sql
```

Migration order:

1. Add nullable `user_id` to tenant-scoped tables.
2. Backfill current local data to one known Clerk test user.
3. Add indexes on `user_id`.
4. Change workflows and API routes to write and filter by `user_id`.
5. Verify two-user isolation.
6. Tighten `user_id` to `NOT NULL`.
7. Replace global `customers.email` uniqueness with `(user_id, email)`.

Draft SQL shape:

```sql
ALTER TABLE customers ADD COLUMN user_id VARCHAR(255) NULL;
ALTER TABLE brand_profiles ADD COLUMN user_id VARCHAR(255) NULL;
ALTER TABLE posts ADD COLUMN user_id VARCHAR(255) NULL;

CREATE INDEX idx_customers_user_id ON customers(user_id);
CREATE INDEX idx_brand_profiles_user_id ON brand_profiles(user_id);
CREATE INDEX idx_posts_user_id ON posts(user_id);
```

After backfill and app/workflow updates:

```sql
ALTER TABLE customers MODIFY user_id VARCHAR(255) NOT NULL;
ALTER TABLE brand_profiles MODIFY user_id VARCHAR(255) NOT NULL;
ALTER TABLE posts MODIFY user_id VARCHAR(255) NOT NULL;
```

Email uniqueness change must be reviewed against the real current index name before applying:

```sql
ALTER TABLE customers DROP INDEX email;
ALTER TABLE customers ADD UNIQUE KEY unique_customers_user_email (user_id, email);
```

## Frontend Work

1. Install Clerk for Next.js.
2. Add Clerk provider in `apps/web/src/app/layout.tsx`.
3. Add route middleware to protect app routes.
4. Add sign-in/sign-up routes.
5. Replace direct browser-to-n8n calls with local API route calls.
6. Keep client payload validation in `n8n-client.ts`, but move server-only webhook URLs and internal auth into API route utilities.

Target API route groups:

```text
apps/web/src/app/api/customers/route.ts
apps/web/src/app/api/customers/[id]/route.ts
apps/web/src/app/api/brand-profiles/route.ts
apps/web/src/app/api/brand-profiles/[id]/route.ts
apps/web/src/app/api/posts/route.ts
apps/web/src/app/api/posts/[id]/route.ts
apps/web/src/app/api/ai/content-ideas/route.ts
apps/web/src/app/api/ai/caption/route.ts
apps/web/src/app/api/ai/rewrite-caption/route.ts
apps/web/src/app/api/dashboard/route.ts
apps/web/src/app/api/workflow-logs/route.ts
apps/web/src/app/api/scheduled-posts/route.ts
apps/web/src/app/api/schedule-simulation/route.ts
```

## Environment Variables

Browser-safe:

```text
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
```

Server-only:

```text
CLERK_SECRET_KEY
N8N_INTERNAL_API_SECRET
N8N_CREATE_CUSTOMER_WEBHOOK_URL
N8N_LIST_CUSTOMERS_WEBHOOK_URL
...
```

Remove or stop using `NEXT_PUBLIC_N8N_*` once the API route migration is complete.

## n8n Workflow Work

For every protected webhook:

1. Validate `X-Internal-Auth`.
2. Require `user_id` from the trusted server request body.
3. Write `user_id` on new `customers`, `brand_profiles`, and `posts` rows.
4. Filter list/detail/update/review/schedule queries by `user_id`.
5. For child entities, verify parent `customer_id` belongs to the same `user_id`.

Tenant-scoped SQL patterns:

```sql
SELECT * FROM customers
WHERE user_id = ?
ORDER BY created_at DESC;
```

```sql
SELECT bp.*
FROM brand_profiles bp
JOIN customers c ON c.id = bp.customer_id
WHERE bp.id = ? AND bp.user_id = ? AND c.user_id = ?;
```

```sql
UPDATE posts
SET status = ?
WHERE id = ? AND user_id = ?;
```

## Verification

Use two Clerk users:

1. User A creates a customer, brand profile, and post.
2. User B creates separate records.
3. User A cannot list, detail, update, approve, schedule, or simulate User B records.
4. Direct n8n webhook calls without `X-Internal-Auth` fail.
5. Direct n8n webhook calls with `user_id` but without valid internal auth fail.
6. Browser network requests do not show internal n8n secrets.
7. Existing local MVP flows still work after login.

## Implementation Sequence

1. Add database migration file and document manual backfill value.
2. Add Clerk dependency, provider, middleware, and auth pages.
3. Add a shared server-only n8n proxy helper.
4. Add Next.js API routes endpoint by endpoint.
5. Switch frontend calls from n8n URLs to `/api/...`.
6. Update n8n workflows for internal auth and `user_id`.
7. Run local verification with two users.
8. Sync `docs/06-DATABASE-SCHEMA.md`, `docs/08-FRONTEND-SPEC.md`, `docs/09-BACKEND-CONTRACT.md`, and `docs/16-CURRENT-STATE.md` after implementation.

## Non-Goals

Do not start these during Phase 5A:

- Real social media publishing
- Billing
- Production deployment
- Redis/rate limiting
- Advanced analytics


