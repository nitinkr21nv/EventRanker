# EventRanker — System Architecture

## 1. High-Level Overview

```
React + Vite + TypeScript (frontend/)
        │
        │ REST / JSON (Bearer JWT via Supabase Auth)
        ▼
Node.js + Express + TypeScript (backend/)
   ├── Auth & RBAC Middleware (planned v1)
   ├── Discovery Service (Tavily free tier + discovery_cache)
   ├── Credibility Service (source evidence + Gemini free tier)
   ├── Recommendation Engine (profile skills/interests/eligibility)
   ├── Budget Guardrail (hard daily/monthly limits + offline fallback)
   └── Signed URL Service (private Supabase Storage bucket: certificates)
        │
        ▼
Supabase PostgreSQL (RLS on every public table) + Private Storage
```

## 2. Planned REST API Structure

| Namespace | Purpose | Minimum Role |
|---|---|---|
| `GET /api/health` | Liveness, runtime mode, integration readiness, API budget config (implemented in Phase 1). | Public |
| `/api/v1/auth` | Session verification, profile bootstrap, college authorization status. | Public / Authenticated |
| `/api/v1/events` | List/filter/search verified events, event detail, lifecycle filters, college event publishing. | Public read / `college_admin`+ write |
| `/api/v1/discovery` | Trigger cached Tavily multi-source discovery runs, inspect dedup matches. | `platform_admin` |
| `/api/v1/recommendations` | Ranked event suggestions from student skills, interests, eligibility, location. | `student` |
| `/api/v1/student` | Bookmarks, participations, participation history, achievements, notices feed. | `student` |
| `/api/v1/teams` | Team finder posts, join/leave requests for an event. | `student` |
| `/api/v1/certificates` | Upload metadata, request short-lived signed URLs, checksum verification. | Owner / `college_admin` (same college) / `platform_admin` |
| `/api/v1/college` | Authorized student roster, publish college events, notices, approve participation/leave requests. | `college_admin` |
| `/api/v1/admin` | Human review queue for `needs_review` events, API usage & budget controls, audit logs. | `platform_admin` |

## 3. Role-Based Authorization (RBAC)

Three roles stored on `public.profiles.role`:
- `student`: Read verified events, manage own bookmarks/participations/team posts/certificates/approval requests, read own college notices.
- `college_admin`: Everything needed to manage their own `college_id` (scoped strictly via `current_user_college_id()`), publish college hackathons, send notices, verify certificates, and approve/reject participation or leave requests.
- `platform_admin`: Full platform moderation, human review queue (`event_reviews`), source registry, API budgets/cache inspection, and immutable `audit_logs`.

Enforcement layers:
1. Express middleware verifies Supabase JWT and attaches role + `college_id`.
2. Supabase Row-Level Security (RLS) enforces identical tenant and ownership rules directly in PostgreSQL so even a bug in application code cannot leak another student's certificates or another college's requests.

## 4. Event Lifecycle & Data Retention

```
registration_open -> registration_closed -> ongoing -> completed -> archived
```

- Transitioning an event to `archived` sets `lifecycle_status = 'archived'` and `archived_at = now()`.
- Events referenced by `participations`, `certificates`, `achievements`, or `event_reviews` use `ON DELETE RESTRICT` so historical student records and verified certificates can never be accidentally destroyed.
- `discovery_cache` rows expire automatically after `DISCOVERY_CACHE_TTL_HOURS` (default 12h) and can be pruned periodically without touching any event or student record.
- API usage logs are retained for quota auditing and cost transparency.

## 5. Private Certificate Storage

- Supabase Storage bucket: `certificates` (`public = false`).
- Allowed MIME types: `application/pdf`, `image/png`, `image/jpeg`. Max file size: `2 MB`.
- Object path convention: `<user_id>/<certificate_id>/<sanitized_filename>`.
- Every upload records `sha256_checksum`, `byte_size`, `mime_type`, and optional `verified_by` in `public.certificates`.
- Files are never exposed via public URLs; backend issues short-lived signed URLs (e.g., 60–300 seconds) only after confirming owner, same-college `college_admin`, or `platform_admin` access.

## 6. Duplicate Prevention Strategy

When a hackathon appears across Unstop, Devpost, Devfolio, Hack2skill, and a college website:
1. **Primary exact key (`canonical_url_hash`)**: Normalize URL (lowercase hostname, strip `www.`, strip `utm_*`/tracking params, trim trailing slash) and hash with SHA-256. Stored as `UNIQUE` on `events.canonical_url_hash` and `event_source_links.source_url_hash`.
2. **Secondary deterministic fingerprint (`dedup_fingerprint`)**: `slug(title) + '|' + slug(organizer_name) + '|' + YYYY-MM(starts_at)`. Indexed for fast candidate lookup.
3. **Human-assisted merge**: Potential duplicates attach their alternate URL to `event_source_links` pointing to the single canonical `event_id` rather than creating duplicate event rows.

## 7. Free-Tier API Budget & Offline Demo Mode

- Hard server-side caps configured via `.env` (`TAVILY_DAILY_BUDGET`, `TAVILY_MONTHLY_BUDGET`, `GEMINI_DAILY_BUDGET`, `GEMINI_MONTHLY_BUDGET`).
- Every outbound request checks `discovery_cache` first; cache hits log `cache_hit = true` and `credits_used = 0`.
- When budget is exhausted or API keys are absent, the platform serves cached responses or switches transparently to **clearly labeled `demo-offline` mode** (`is_demo = true`). No fake "verified" live events are mixed into real results.
