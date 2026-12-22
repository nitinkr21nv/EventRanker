# EventRanker — REST API Documentation

**Base URL (Production):** `https://eventranker-api.onrender.com`  
**Health Check:** `GET /api/health`  
**Authentication:** Bearer JWT issued by Supabase Auth (`Authorization: Bearer <access_token>`).  
**Rate Limiting:** Sliding-window limiter (`120 requests/minute` per IP on `/api`; returns HTTP `429` with `Retry-After`).  
**Error Format:** `{ "error": "<code>", "message": "<safe summary>", "requestId": "<uuid>" }` (stack traces and secrets are never returned in production).

---

## 1. System & Public Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns service status, runtime mode, integration readiness (`configured`/`pending_config`), and configured budget caps (never keys). |
| `GET` | `/api/v1/events` | Public (RLS) | Lists verified, publicly visible events from PostgreSQL. Supports `?q=`, `?mode=`, `?lifecycle=`, `?verification=`, and `?sort=`. Triggers zero external AI calls. |
| `GET` | `/api/v1/events/:slug` | Public (RLS) | Returns event details, credibility evidence, and attributed source links for a verified event. |

---

## 2. Authentication & Profile

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/auth/me` | `requireAuth` | Validates caller JWT via Supabase Auth and returns the authenticated user's profile (`role`, `college_id`, skills, interests, preferences). |
| `PATCH` | `/api/v1/profile` | `requireAuth` | Updates safe profile/onboarding fields only (Zod-validated). Role, `is_authorized`, and `college_id` escalation attempts are rejected (`400` + Postgres guard trigger). |
| `GET` | `/api/v1/student/access` | `student`, `platform_admin` | Verifies student RBAC access. |
| `GET` | `/api/v1/college/access` | `college_admin`, `platform_admin` | Verifies college admin RBAC access. |
| `GET` | `/api/v1/organizer/access` | `organizer`, `platform_admin` | Verifies organizer RBAC access. |

---

## 3. Discovery, AI Verification & Moderation

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/discovery/budget` | `platform_admin` | Returns persisted Tavily and Gemini usage against daily/monthly and cumulative 10% dev caps. |
| `POST` | `/api/v1/discovery/run` | `platform_admin` | Manual-only Tavily discovery trigger (approved domains, cache-first, URL normalization, dedup, persists strictly as `pending`). |
| `GET` | `/api/v1/admin/events/queue` | `platform_admin` | Lists `pending` and `needs_review` events with evidence and warnings. |
| `POST` | `/api/v1/admin/verify/batch` | `platform_admin` | Manual batched Gemini advisory credibility check (`gemini-2.5-flash`, prompt-injection guards, Zod validation, 7-day content-hash cache). Never auto-publishes. |
| `POST` | `/api/v1/admin/events/:id/review` | `platform_admin` | Human moderation decision (`verified`, `needs_review`, `rejected`) writing an immutable row to `event_reviews`. |
| `GET` | `/api/v1/admin/reviews` | `platform_admin` | Returns the immutable moderation review log. |
| `GET` | `/api/v1/admin/budgets` | `platform_admin` | Summary of provider readiness, quota ceilings, and `autoDiscoveryEnabled: false`. |

---

## 4. Recommendations, Ranking & Grounded Assistant

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/recommendations` | `requireAuth` | Computes deterministic `EventRank Score` (`0–100`) and eligibility (`eligible`, `ineligible`, `insufficient_information`). Automatically excludes `registration_closed`, `completed`, `archived`, and expired `registration_deadline` events (`0` AI calls). |
| `POST` | `/api/v1/assistant/query` | `requireAuth` | Retrieval-grounded Q&A over live database records with citations (`0` Tavily/Gemini calls). |

---

## 5. Student Workspace (`student.ts`)

All routes enforce `requireAuth`, owner RLS, and strict Zod validation (`isSafeHttpUrl` blocks `javascript:`/`data:`/`file:` URLs).

- `GET / POST / DELETE /api/v1/student/bookmarks` — Saved hackathons.
- `GET / POST / PATCH /api/v1/student/participations` — Application and participation tracking (`ON DELETE RESTRICT` retention).
- `GET / POST /api/v1/teams`, `POST /api/v1/teams/:id/join` — Team finder posts and join requests.
- `GET / POST /api/v1/student/achievements` — Personal achievement records.
- `GET / POST /api/v1/student/approvals` — Duty-leave / authorization requests.
- `GET / POST /api/v1/student/certificates`, `POST /api/v1/student/certificates/upload-url`, `GET /api/v1/student/certificates/:id/download-url` — Private Supabase Storage (`certificates`, max **2 MB**, PDF/PNG/JPEG only, SHA-256 checksum, owner path verification, **120-second** signed download URLs).

---

## 6. College Administration (`college.ts`)

Scoped to the caller's `college_id` under PostgreSQL RLS.

- `GET /api/v1/college/students` (`college_admin`, `platform_admin`) — College student roster.
- `PATCH /api/v1/college/students/:id/authorize` (`college_admin`, `platform_admin`) — Toggle student authorization.
- `GET / POST /api/v1/college/notices` — Same-college notices (`GET` available to authenticated students in the same college; `POST` restricted to admins).
- `GET / PATCH /api/v1/college/approvals` (`college_admin`, `platform_admin`) — Review and decide student approval requests.

---

## 7. Organizer Workspace (`organizer.ts`)

- `GET /api/v1/organizer/events` (`organizer`, `platform_admin`) — Owned event submissions only for organizers.
- `POST /api/v1/organizer/events` (`organizer`, `platform_admin`) — Submit event strictly as `pending` (`credibility_score: null`, `is_demo: false`).
- `PATCH /api/v1/organizer/events/:id` (`organizer`, `platform_admin`) — Edit owned event; verification fields are stripped and Postgres trigger resets edited verified events to `needs_review`.
- `GET /api/v1/organizer/events/:id/reviews` (`organizer`, `platform_admin`) — Ownership-checked moderation history.
