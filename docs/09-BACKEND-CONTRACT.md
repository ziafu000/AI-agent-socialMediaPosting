# 09 - Backend Contract

This document separates the current local n8n contract from the target production contract.

## Current Backend Style

The current backend is implemented as a Next.js API proxy in front of n8n workflows exposed through webhooks.

Current request flow:

```text
Next.js browser client -> Clerk-protected Next.js API proxy -> n8n webhook -> MySQL
```

The current local MVP works, but it is not a production security boundary.

## Current Contract Rules

Current app-layer contract:
- Browser requests require Clerk auth through middleware/API route checks.
- Browser calls `/api/n8n/[endpoint]`, not direct n8n URLs.
- Next.js derives `user_id` from Clerk `auth()` and forwards it to n8n.
- Next.js sends `X-Internal-Auth` using `N8N_INTERNAL_API_SECRET`.

Current n8n/database gap:
- Exported n8n workflows still need to reject missing/invalid `X-Internal-Auth`.
- SQL queries still need to filter tenant-scoped tables by trusted `user_id`.
- The `user_id` migration draft exists but must be applied/backfilled before full isolation.

The actual database schema source is:
- `docker/mysql/init/001_init.sql`

## Current Entity Contracts

### Customers

Core fields:
- `id`
- `name`
- `email`
- `phone`
- `company`
- `industry`
- `status`
- `notes`
- timestamps

Current limitation:
- `email` is globally unique.
- There is no `user_id` owner column yet.

### Brand Profiles

Core fields:
- `id`
- `customer_id`
- `brand_name`
- `brand_voice`
- `target_audience`
- `industry`
- `brand_colors`
- `logo_url`
- `website_url`
- `social_handles`
- `content_guidelines`
- timestamps

Current limitation:
- Ownership is only indirect through `customer_id`.
- There is no tenant isolation yet.

### Posts

Core fields:
- `id`
- `customer_id`
- `brand_profile_id`
- `title`
- `content`
- `platform`
- `status`
- `scheduled_at`
- `published_at`
- `ai_generated`
- `metadata`
- timestamps

Current statuses:
- `draft`
- `scheduled`
- `published`
- `failed`

Current limitation:
- No real social media publishing integration is implemented yet.
- Post ownership is not isolated by authenticated user yet.

### Workflow Logs

Core fields:
- `id`
- `workflow_name`
- `execution_id`
- `status`
- `input_data`
- `output_data`
- `error_message`
- timestamps

Current use:
- Operational logging for n8n workflows.

## Current API Response Shape

Keep responses predictable for frontend code:

```json
{
  "success": true,
  "data": {},
  "message": "Optional message"
}
```

Error shape:

```json
{
  "success": false,
  "error": "Human-readable error"
}
```

## Current Limitations

The current backend contract is Phase 5A in progress:
- Tenant/user isolation is not complete until n8n SQL is updated and verified.
- n8n workflow exports still need internal auth validation.
- Database `user_id` migration still needs to be applied/backfilled.
- Direct n8n webhook URLs may still exist in n8n, but browser code no longer calls them directly.
- n8n SQL queries are not consistently scoped by authenticated user yet.

## Target Phase 5A Contract

Phase 5A defines a production-safe internal contract between Next.js server routes and n8n. The Next.js side is implemented; the n8n workflow side still needs to be updated/imported.

Target request flow:

```text
Browser -> Next.js API route -> n8n protected webhook -> MySQL
```

Target rules:
- Browser never sends trusted `user_id` directly to n8n.
- Next.js verifies the authenticated session.
- Next.js derives `user_id` from Clerk/server-side auth.
- Next.js forwards trusted `user_id` to n8n.
- Next.js includes internal auth when calling n8n.
- n8n rejects requests without valid internal auth.
- n8n queries must filter tenant-scoped tables by `user_id`.

## Target Protected Request Metadata

Recommended server-to-n8n metadata:
- `user_id` - trusted authenticated user id
- `request_id` - optional trace id
- `source` - expected internal caller identifier
- internal auth header or API key

Do not trust equivalent fields when they come directly from browser requests.

## Target Error Semantics

Recommended production errors:
- `401` - missing or invalid user session at Next.js boundary
- `403` - internal auth failed or user cannot access resource
- `404` - resource not found within current user's tenant scope
- `409` - unique constraint or state conflict
- `422` - validation error
- `500` - unexpected workflow/server error

## Migration Rules

During Phase 5A, keep every endpoint labeled as either current or target.

Do not update only one layer. Contract-impacting changes must be synchronized across:
- database schema
- n8n workflows
- frontend request client/API routes
- documentation

Safe migration order:
1. Done: add `user_id` target schema and migration draft.
2. Done: add authentication to frontend/server routes.
3. Done on Next.js side: send internal auth to n8n entrypoints.
4. Done: move frontend calls behind Next.js server route `/api/n8n/[endpoint]`.
5. Next: update n8n entrypoints to validate internal auth.
6. Next: update SQL queries to filter by `user_id`.
7. Next: apply/backfill migration and verify tenant isolation with at least two users.

## Out of Scope Until After Phase 5A

Do not prioritize these until tenant isolation and internal API security are complete:
- Real social platform posting APIs
- Multi-workspace billing plans
- Advanced analytics
- External customer self-service portals
- Large-scale queue optimization
