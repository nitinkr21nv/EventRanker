# EventRanker — Project State & Production-Readiness Audit

**Last Updated:** 2026-12-22
**Current Phase:** **Phase 11C — Final Production Polish & Submission Readiness (COMPLETE)**
**Deployment Status:** **ALL LIVE** — GitHub (`main` auto-deploy) · Vercel Frontend · Render Free Backend · Supabase PostgreSQL/RLS
**Live Public Catalog:** **6 manually verified, currently open Indian college hackathons** (`verification_status = 'verified'`, `credibility_score = null`).

## Live Deployment Links (Verified)
- **GitHub:** https://github.com/nitinkr21nv/EventRanker (`main`, zero `.env`/secret files committed)
- **Frontend (Vercel Production):** https://eventranker.vercel.app (all 8 tested routes return HTTP `200`, `VITE_API_BASE_URL=https://eventranker-api.onrender.com`, SPA rewrite + security headers via `frontend/vercel.json`, auto-deploys from `main`)
- **Backend (Render Free Tier):** https://eventranker-api.onrender.com (`Deploy succeeded | Live`, `plan: free`, `autoDeploy: true` via `render.yaml` Blueprint, `healthCheckPath: /api/health`, `CORS_ORIGIN=https://eventranker.vercel.app,http://localhost:5173`)
  - Verified live `6/6`: `/api/health` (`200`, CORS allowed for `https://eventranker.vercel.app`, `supabase/tavily/gemini: configured`), `/api` (`200`), `/api/v1/events` (`200`, `source: supabase_rls`), `/api/v1/auth/me` (`401` no token), `/api/v1/admin/budgets` (`401` no token), `/api/nonexistent` (`404`).

## 1. Verified Infrastructure & Security
- **Supabase Host:** `bljfppnsdqnclzhtruzy.supabase.co`
- **Env Hygiene:**
  - `backend/.env` and `frontend/.env` are both confirmed `.gitignore`d (`git check-ignore`).
  - `frontend/.env` now uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (`sb_publishable`) — **zero** service-role/Tavily/Gemini keys exposed in browser source.
  - `backend/.env` has `SUPABASE_URL`, `SUPABASE_ANON_KEY` (`sb_publishable`), `SUPABASE_SERVICE_ROLE_KEY` (`sb_secret`), `TAVILY_API_KEY`, `GEMINI_API_KEY` configured.
- **Database Schema (`0001_initial_schema.sql`):**
  - **17/17 tables** live and reachable (all currently at `0` rows — clean unseeded database).
  - **RLS active:** anonymous reads of `events`, `certificates`, and `audit_logs` all return `200 []`.
  - **Private Storage Bucket:** `certificates` (`public: false`, `file_size_limit: 2097152` / 2 MB, allowed MIME types: `application/pdf`, `image/png`, `image/jpeg`).

## 2. Critical Fixes Applied in Audit (3D Landing Page Untouched)
1. **Backend env loading fix** (`backend/src/config/env.ts`): falls back to resolving `backend/.env` relative to the module so running from monorepo root detects Supabase, Tavily, and Gemini correctly.
2. **Rate limiter middleware** (`backend/src/middleware/rateLimit.ts`): added zero-dependency sliding-window rate limiter (`120 req/min` per IP) on `/api` with standard `429` JSON + `Retry-After`.
3. **Supabase JWT auth & RBAC middleware** (`backend/src/middleware/auth.ts`): added fail-closed `requireAuth` (verifies Bearer JWT via `/auth/v1/user` and loads role/college from `public.profiles`) and `requireRole(...)` guard.
4. **Live `/api/v1` endpoints** (`backend/src/routes/v1/index.ts`):
   - `GET /api/v1/events`: queries live Supabase under RLS using the publishable/anon key.
   - `GET /api/v1/auth/me`: protected by `requireAuth`.
   - `GET /api/v1/admin/budgets`: protected by `requireAuth` + `requireRole("platform_admin")` (returns quota caps only, never keys).
5. **Frontend crash safety** (`frontend/src/components/AppErrorBoundary.tsx` + `frontend/src/App.tsx`): wrapped `<Routes>` so unexpected runtime or lazy-chunk errors never white-screen the app.
6. **Demo state persistence** (`frontend/src/context/DemoStateContext.tsx`): persisted bookmarks, applications, team posts, notices, student authorization toggles, and review logs in `localStorage` (`eventranker_demo_state_v1`), cleared cleanly by `"Reset demo"`.

## Phase 3 Completed (Auth, Profile Onboarding & RBAC)
- **Additive SQL migration** (`supabase/migrations/0002_auth_profiles_and_roles.sql`, validated by `pg-query-emscripten`: `11` statements OK):
  - Adds `organizer` to `public.user_role` enum (non-destructive).
  - Adds `onboarding_completed` column to `public.profiles`.
  - Adds `handle_new_user()` trigger on `auth.users` auto-creating `public.profiles` strictly with `role = 'student'`, `is_authorized = false`, `ON CONFLICT (id) DO NOTHING` (prevents duplicates & role escalation).
  - Adds organizer-scoped RLS policies on `public.events` (own events, `pending` only on insert).
- **Backend Auth/Profile/RBAC** (`backend/src/middleware/auth.ts`, `backend/src/routes/v1/index.ts`):
  - Extended `AppRole` with `"organizer"`.
  - Added `PATCH /api/v1/profile` (Zod-validated safe columns only, forwarded with caller's Bearer JWT so Postgres RLS + guard trigger stay authoritative).
  - Expanded `GET /api/v1/auth/me` to return full profile.
  - Added role verification guards: `GET /api/v1/student/access`, `GET /api/v1/college/access`, `GET /api/v1/organizer/access`, and `GET /api/v1/admin/budgets`.
- **Frontend Auth UI & Protected Routes**:
  - Installed `@supabase/supabase-js` in `@eventranker/frontend` (store on `D:`).
  - Added browser-safe client (`frontend/src/lib/supabase.ts`, publishable key only) and `AuthProvider` (`frontend/src/context/AuthContext.tsx`: signUp, signIn, signOut, password reset/update, persistent session via `onAuthStateChange`).
  - Upgraded `AuthPages.tsx`: real Login, Register (email verification notice), Forgot Password (`/forgot-password`), Reset Password (`/reset-password`), strictly separated from offline demo preview links (`?demo=1`).
  - Added `ProfilePage.tsx` (`/profile`) for onboarding, preferences, skills, interests, and preferred event modes (connected to PostgreSQL).
  - Added `ProtectedRoute.tsx` guarding `/student`, `/college`, and `/admin` with clear unauthorized/profile-setup states.
- **Phase 3 Test Results:**
  - `pnpm typecheck`: PASS (frontend + backend exit 0)
  - `pnpm build`: PASS (`index-BJB_yi9A.js` 664.01 kB / gzip 198.67 kB; lazy `OpportunityScene-DjrCB57s.js` 560.00 kB / gzip 140.07 kB; backend `tsc` clean)
  - `0002_auth_profiles_and_roles.sql`: **PASS** (`pg-query-emscripten`, 11 statements)
  - Backend Auth/RBAC smoke tests: **9/9 PASS** (all protected routes return `401` on missing/forged tokens)
- **Additive SQL migration APPLIED & VERIFIED in live Supabase (`bljfppnsdqnclzhtruzy`):**
  - `user_roles`: `{student,college_admin,platform_admin,organizer}`
  - `has_onboarding_col`: `true`
  - `has_signup_trigger`: `true` (`on_auth_user_created`)
  - `organizer_policies`: `3` (`::text = 'organizer'` for enum transaction safety, avoiding `55P04`)
  - `rls_tables_count`: `17`
- **Live End-to-End Auth, RLS & RBAC Suite (`14/14 PASS`, temporary test users cleaned up):**
  - Test account creation & real password login (A & B): `PASS`
  - `on_auth_user_created` auto-created Student A profile (`role=student`, `is_authorized=false`, `onboarding_completed=false`): `PASS`
  - `PATCH /api/v1/profile` on live Render persisted `department=Computer Engineering` to Supabase: `PASS`
  - Blocked self-escalation `role->platform_admin` (`400`), `is_authorized->true` (`400`), `college_id` change (`400`): `PASS`
  - Cross-student RLS isolation (Student A reading Student B's profile returned `0` rows): `PASS`
  - Live Render RBAC matrix with Student JWT: `/api/v1/auth/me` (`200`), `/api/v1/student/access` (`200`), `/api/v1/college/access` (`403`), `/api/v1/organizer/access` (`403`), `/api/v1/admin/budgets` (`403`): `PASS`
  - `POST /auth/v1/logout` (`204`): `PASS`
  - Cleanup: removed all `4` temporary `e2e.student.*` test accounts.

## Phase 4 Completed (Tavily Discovery, Dedup, Cache & Budget Guardrails)
- **Actual API Quota Checked First (`GET https://api.tavily.com/usage`):**
  - Plan: `Researcher` free tier (`1000` credits/month, `paygo_limit: null`).
  - **10% Cumulative Dev Ceiling:** `100` credits max (`900+` reserved for live demo & future use).
  - **Phase 4 Actual Consumption:** **`1` Tavily credit** (`0.1%` of quota; `99` remaining in dev ceiling, `999/1000` total plan remaining).
  - **Gemini API Calls in Phase 4:** **`0`**.
- **Backend Services Added:**
  - `backend/src/services/discoveryUtils.ts`: deterministic `normalizeUrl`, `sha256Hex`, `buildDedupFingerprint`, `classifySource` (approved: `devfolio.co`, `devpost.com`, `unstop.com`, `hack2skill.com`, `*.edu`/`*.ac.in`/`*.edu.in`), `resolveLifecycle` (expired deadlines -> `registration_closed`), `extractStructuredEvent` (never fabricates unknown dates/prizes).
  - `backend/src/services/apiBudget.ts`: persistent Supabase `discovery_cache` + `api_usage_logs` budget enforcement (`TAVILY_DEV_MAX_CREDITS = 100`, Gemini dev ceiling `0` in Phase 4, fail-closed on DB errors).
  - `backend/src/services/tavilyDiscovery.ts`: manual-only `runManualDiscovery` (cache-first, `include_domains` restricted to approved sources, exact `canonical_url_hash` + secondary `dedup_fingerprint` merging into `event_source_links`, persists strictly as `verification_status = 'pending'`, `is_demo = false`).
- **API Endpoints Added (`backend/src/routes/v1/index.ts`):**
  - `GET /api/v1/events`: now supports `q`, `mode`, `lifecycle`, `verification`, `sort` against Supabase RLS (**zero** Tavily/Gemini calls on page visits).
  - `GET /api/v1/discovery/budget` (`platform_admin` only): persisted usage vs 10% dev ceiling & reserved demo quota.
  - `POST /api/v1/discovery/run` (`platform_admin` only): authorized manual discovery trigger. Automatic recurring discovery is disabled.
- **Frontend (`frontend/src/pages/DiscoverPage.tsx`):**
  - Connected to real `GET /api/v1/events` with honest source indicator (live Supabase RLS vs demo fixture fallback when no public verified events exist yet), clearly distinguishing `verified`, `pending`, `needs_review`, and `demo fixture` items. Zero external API calls triggered on page load/refresh.
- **Phase 4 Test Results (`11/11 PASS`):**
  - Unit tests (URL normalization, approved sources, expired deadline lifecycle, structured extraction, dedup fingerprint): **5/5 PASS**.
  - Auth guard tests (`GET /api/v1/discovery/budget` & `POST /api/v1/discovery/run` -> `401` without JWT): **2/2 PASS**.
  - Live Tavily call (1 credit): `discovered=5, inserted=5, merged=0, skipped=0, credits=1` -> **PASS**.
  - Second identical call (cache hit): `cacheHit=true, credits=0, merged=5` -> **PASS**.
  - Budget ledger (`tavily=1/100`, `left=99`, `gemini=0`): **PASS**.
  - Tavily `/usage` check (`plan_usage=0/1000` async reporting lag; local ledger conservatively counts `1` spent): **PASS**.
  - `pnpm typecheck` & `pnpm build`: **PASS**.

## Phase 5 Completed (Gemini AI Verification, Prompt-Injection Guards & Human Moderation)
- **Model Verified Read-Only (`GET /v1beta/models`):** `gemini-2.5-flash` available on free tier (`200`).
- **API Usage Accounting (Cumulative Across Phases 4–5):**
  - **Gemini:** **`1` single batched request** (evaluated all 5 pending events at once; `9` remaining in conservative `10`-request dev ceiling; **0** retries, **7-day content-hash cache** prevents repeat analysis).
  - **Tavily:** **`0` calls in Phase 5** (cumulative remains **`1/100`** dev ceiling, **`999/1000`** plan remaining).
- **Credibility Engine Added (`backend/src/services/credibilityEngine.ts`):**
  - Prompt-injection hardening (`sanitizeUntrustedText` strips control chars and closing `<untrusted_event_json>` tags).
  - Deterministic rule warnings (`computeRuleWarnings`: missing deadline, `"John Doe"` placeholder text, `/amp` URL, title/summary year mismatch, fee mentions) merged with AI output — hallucinations cannot erase real flags.
  - Strict Zod schema validation (`batchAssessmentSchema`, score `0..100`, confidence `low|medium|high`, advisory `recommended_status`).
  - Advisory only: persists `credibility_score` + structured `credibility_evidence` on `events` and routes strictly to `needs_review` (never auto-publishes without human approval).
- **API Endpoints Added (`backend/src/routes/v1/index.ts`):**
  - `GET /api/v1/events/:slug`: public RLS-enforced detail endpoint with `credibility_evidence` & `event_source_links`.
  - `GET /api/v1/admin/events/queue` (`platform_admin` only): pending & `needs_review` moderation queue.
  - `POST /api/v1/admin/verify/batch` (`platform_admin` only): manual batched Gemini advisory trigger (no automatic/recurring runs).
  - `POST /api/v1/admin/events/:id/review` (`platform_admin` only): final approve/reject/needs_review decision writing immutable `event_reviews` audit rows.
  - `GET /api/v1/admin/reviews` (`platform_admin` only): immutable moderation audit trail.
- **Phase 5 Test Results (`12/12 PASS`):**
  - Prompt-injection sanitizer, rule warnings (`warnings=5`), Zod out-of-range rejection (`150`): **3/3 PASS**.
  - Auth guards on all 4 moderation/verify endpoints (`401` without JWT): **4/4 PASS**.
  - Live batched Gemini verification (`model=gemini-2.5-flash`, `requests=1`, `assessed=5`): advisory scores `45/high/needs_review` (Interloop year mismatch), `50/high/needs_review` (HackTCNJ, HenHacks, DragonHacks), `30/high/needs_review` (RebelHacks `"John Doe"` judges) -> **PASS**.
  - Second identical batch (`cacheHit=true, requests=0`): **PASS**.
  - Public anon feed remains empty (`anon_rows=0`) until human approval: **PASS**.
  - Budget ledger (`tavily=1/100`, `gemini=1/10`, `left=9`): **PASS**.
  - `pnpm typecheck` & `pnpm build`: **PASS**.

## Phase 6 Completed (EventRank Score, Eligibility, Grounded Assistant & Live Admin UI)
- **Zero External API Spend in Phase 6:**
  - **Tavily:** `0` calls in Phase 6 (cumulative **`1/100`** dev ceiling, **`999/1000`** plan remaining).
  - **Gemini:** `0` calls in Phase 6 (cumulative **`1/10`** dev ceiling, **`9/10`** remaining).
- **Deterministic Ranking & Eligibility Engine (`backend/src/services/rankingEngine.ts`):**
  - `computeEligibility`: returns `eligible`, `ineligible`, or `insufficient_information` (never fabricates missing rules or student credentials).
  - `computeEventRankScore`: transparent `0..100` breakdown across skills (`40`), interests/tags (`20`), mode preference (`15`), location (`10`), and verification trust (`15`), returning `matchingSkills`, `missingSkills`, `matchingInterests`, and explainable `reasons`.
  - `answerOpportunityQuestion`: local retrieval-grounded assistant citing real DB records with zero Gemini/Tavily calls.
- **API Endpoints Added (`backend/src/routes/v1/index.ts`):**
  - `GET /api/v1/recommendations` (`requireAuth`): reads caller's real Postgres profile + verified events and returns deterministic ranked matches (`aiCallsUsed: 0`).
  - `POST /api/v1/assistant/query` (`requireAuth`): grounded local Q&A over live DB records (`aiCallsUsed: 0`).
- **Phase 5 Admin UI Integration (`frontend/src/pages/AdminDashboard.tsx`):**
  - When signed in as real `platform_admin`, connects directly to live `GET /api/v1/admin/events/queue`, `POST /api/v1/admin/events/:id/review`, `GET /api/v1/admin/reviews`, and `GET /api/v1/discovery/budget`. Displays advisory AI notes, warning indicators, and live immutable `event_reviews` audit rows. Keeps demo preview cleanly separated when not signed in.
- **Phase 6 Test Results (`10/10 PASS`):**
  - Eligibility (`eligible`, closed `ineligible`, grad-year `ineligible`, missing text `insufficient_information`): **4/4 PASS**.
  - Ranking breakdown & ordering (`top=76% vs second=20%`): **1/1 PASS**.
  - Grounded assistant (cited matches + honest empty-DB response): **2/2 PASS**.
  - Auth guards (`/api/v1/recommendations` & `/api/v1/assistant/query` -> `401` without JWT): **2/2 PASS**.
  - Budget verification (`tavily=1/100`, `gemini=1/10`): **1/1 PASS**.
  - `pnpm typecheck` & `pnpm build`: **PASS**.

## Phase 7 Completed (Student/College Live CRUD, Private Certificates, Comparison & Grounded Assistant)
- **Zero External API Spend in Phase 7:**
  - **Tavily:** `0` calls (cumulative **`1/100`** dev ceiling; **`999/1000`** total plan remaining).
  - **Gemini:** `0` calls (cumulative **`1/10`** dev ceiling; **`9/10`** remaining).
- **Backend Live CRUD Routers Added:**
  - `backend/src/routes/v1/student.ts`: bookmarks, participations, team finder + join, achievements, student approvals, and private certificates (strict **2 MB** cap, PDF/PNG/JPEG whitelist, SHA-256 checksum, owner path check, 120s signed URLs).
  - `backend/src/routes/v1/college.ts`: student roster & authorization, college notices, and approval workflows (same-college RLS enforced).
- **Frontend Integrations:**
  - `frontend/src/pages/EventDetailPage.tsx`: connected to live `GET /api/v1/events/:slug` (credibility score, advisory evidence, warnings, source links), preserving demo fallback.
  - `frontend/src/components/student/ComparisonAndAssistant.tsx` + `frontend/src/pages/StudentDashboard.tsx`: Opportunity Comparison (up to 3 events) + Grounded Assistant (`POST /api/v1/assistant/query`, `0` AI calls).
- **Phase 7 Test Results (`11/11 PASS`, all temp rows/users cleaned up):**
  - 9 new Student/College endpoints fail closed without JWT (`401`): **PASS**.
  - Certificate `> 2 MB` (`400`), disallowed MIME (`400`), cross-user spoofed path (`403`), valid PDF signed upload URL: **4/4 PASS**.
  - Bookmarks CRUD & participation create with cross-student isolation (`A=1, B=0`): **PASS**.
  - Student blocked from `GET /api/v1/college/students` (`403`): **PASS**.
  - Team finder create & join request: **PASS**.
  - Zero new API spend (`tavily=1/100`, `gemini=1/10`): **PASS**.
  - `pnpm typecheck` & `pnpm build`: **PASS**.

## Phase 8 Completed (Organizer Dashboard, Moderation Integration & 4-Role Live E2E)
- **Zero External API Spend in Phase 8:**
  - **Tavily:** `0` calls (cumulative **`1/100`** dev ceiling; **`999/1000`** total plan remaining).
  - **Gemini:** `0` calls (cumulative **`1/10`** dev ceiling; **`9/10`** remaining).
- **Organizer Backend API (`backend/src/routes/v1/organizer.ts`):**
  - `GET /api/v1/organizer/events` (owned events only for organizers).
  - `POST /api/v1/organizer/events` (forces `verification_status: 'pending'`, `credibility_score: null`, `is_demo: false`, deterministic URL hash & dedup fingerprint).
  - `PATCH /api/v1/organizer/events/:id` (strips verification fields; Postgres trigger resets edited verified events to `needs_review`).
  - `GET /api/v1/organizer/events/:id/reviews` (ownership-checked moderation history).
- **Organizer Dashboard (`frontend/src/pages/OrganizerDashboard.tsx`):**
  - Route `/organizer` protected by `<ProtectedRoute allowedRoles={["organizer", "platform_admin"]}>`.
  - Submit official events, track owned moderation status, and view moderator review notes.
  - Updated `Layout.tsx` nav link + `App.tsx` role guard (removed `organizer` from `/college`).
- **Phase 8 Real 4-Role Live E2E Results (`12/12 PASS`, temp event & 4 users cleaned up):**
  - Role isolation: Student->Organizer (`403`), Student->Admin (`403`), Organizer->College (`403`), Organizer->Admin (`403`), College Admin->Admin (`403`): **5/5 PASS**.
  - Organizer creates event strictly as `pending` (`is_demo=false`): **PASS**.
  - Organizer self-approval blocked by Postgres trigger (`400`): **PASS**.
  - Platform Admin sees submission in queue, approves & writes `event_reviews` row: **2/2 PASS**.
  - Organizer views moderation history for owned event: **PASS**.
  - Approved event visible in public `GET /api/v1/events`: **PASS**.
  - Zero new API spend (`tavily=1/100`, `gemini=1/10`): **PASS**.
  - `pnpm typecheck` & `pnpm build`: **PASS**.
- **Honest Remaining Frontend Wiring Note:** `StudentDashboard.tsx` and `CollegeDashboard.tsx` individual CRUD tabs still display local demo fixtures while authenticated backend CRUD endpoints (`/api/v1/student/*`, `/api/v1/college/*`, `/api/v1/teams/*`) are fully live and tested.

## Phase 9 Completed (Full Live Student & College Dashboards + Complete Lifecycle E2E)
- **Zero External API Spend in Phase 9:**
  - **Tavily:** `0` calls (cumulative **`1/100`** dev ceiling; **`999/1000`** total plan remaining).
  - **Gemini:** `0` calls (cumulative **`1/10`** dev ceiling; **`9/10`** remaining).
- **Live Authenticated Dashboards (Zero Silent Demo Fallback):**
  - `frontend/src/components/student/LiveStudentDashboard.tsx` (mounted by `StudentDashboard.tsx` whenever authenticated): live recommendations (`GET /api/v1/recommendations`), grounded assistant (`POST /api/v1/assistant/query`), bookmarks CRUD, applications/participations, team finder + join requests, achievements, college notices, student approval requests, and **real private 2 MB certificate upload** (SHA-256 checksum + signed upload URL + 120s signed download URL).
  - `frontend/src/components/college/LiveCollegeDashboard.tsx` (mounted by `CollegeDashboard.tsx` whenever authenticated): live college analytics, student roster + authorization toggle, notice creation, and approval decisions (same-college RLS scoped).
  - Demo mode remains strictly isolated when signed out.
- **Phase 9 Full Lifecycle E2E Test Results (`10/10 PASS`, temp college/cert/rows/5 users cleaned up):**
  - Created temporary college tenant: **PASS**.
  - Organizer submits pending event → Admin approves (`event_reviews`): **2/2 PASS**.
  - Student receives ranked recommendation (`0` AI calls) → Grounded assistant answers with citation (`0` AI calls): **2/2 PASS**.
  - Student bookmarks & applies: **PASS**.
  - College publishes notice → visible to same-college Student A (`1`), hidden from Student B (`0`): **PASS**.
  - Student submits duty-leave request → College approves: **PASS**.
  - Private PDF certificate uploaded (`put=200`), metadata saved (`meta=201`), owner signed URL (`200`), cross-user blocked (`404`): **PASS**.
  - Zero new API spend (`tavily=1/100`, `gemini=1/10`): **PASS**.
  - `pnpm typecheck` & `pnpm build`: **PASS**.
- **Honest Browser E2E Note:** Full API/database/storage lifecycle passed `10/10` live against Supabase + Express; interactive Chrome DevTools browser walkthrough of the newly wired authenticated dashboard tabs was not re-run in this turn (server restarted / Chrome DevTools connection not re-checked).

## Phase 10 Completed (Production Hardening, Security, Performance & QA)
- **Zero External API Spend in Phase 10:**
  - **Tavily:** `0` calls (cumulative **`1/100`** dev ceiling; **`999/1000`** total plan remaining).
  - **Gemini:** `0` calls (cumulative **`1/10`** dev ceiling; **`9/10`** remaining).
- **Security & Reliability Hardening:**
  - **Atomic API budget enforcement (`backend/src/services/apiBudget.ts`):** added per-provider async mutex (`withProviderBudgetLock`), `reserveBudgetSlot` pre-reservation rows (`status_code: 102`, fail-closed on DB error), and `finalizeBudgetSlot` settlement. No double-counting with DB rows and zero race conditions under concurrent requests.
  - **Bounded upstream timeouts (`backend/src/utils/safeFetch.ts`):** `AbortSignal.timeout(...)` wired across Supabase Auth/REST (`8s`), Tavily (`15s`), and Gemini (`20s`) in `auth.ts`, `apiBudget.ts`, `tavilyDiscovery.ts`, and `credibilityEngine.ts`.
  - **XSS URL scheme protection (`isSafeHttpUrl`):** blocked `javascript:`, `data:`, and `file:` URLs on organizer `canonical_url` (`organizer.ts`) and student `submission_url` (`student.ts`).
  - **Rate limiter hardening (`backend/src/middleware/rateLimit.ts`, `backend/src/app.ts`):** enabled `app.set("trust proxy", 1)` for accurate client IPs behind Render, added periodic expired-bucket pruning (`.unref()`), and bounded `maxEntries` (`10_000`) to prevent memory leaks.
  - **Structured JSON error logging (`backend/src/middleware/errorHandler.ts`):** emits single-line JSON error logs without secrets/tokens; classifies `TimeoutError`/`AbortError` as HTTP `504` (`upstream_timeout`) and masks internal messages in production (`500`).
  - **Secret hygiene verified:** `git ls-files` confirmed `0` tracked `.env` files; regex scan across all 14 `frontend/dist/assets/*.js` bundles confirmed `0` service-role/Tavily/Gemini keys (only `@supabase/supabase-js` SDK's own prefix check literal `sb_secret_` exists).
- **Performance Optimization (3D Landing Page Preserved Untouched):**
  - **Route-level code splitting (`frontend/src/App.tsx`):** converted all non-landing routes (`DiscoverPage`, `EventDetailPage`, `AuthPages`, `ProfilePage`, `StudentDashboard`, `CollegeDashboard`, `OrganizerDashboard`, `AdminDashboard`, `NotFoundPage`) to `React.lazy` + `<Suspense>` with a lightweight accessible fallback.
  - Initial `index-*.js` chunk reduced from **707.64 kB (206.90 kB gzip)** to **598.56 kB (186.56 kB gzip)** (**-109 kB raw / -20.3 kB gzip**); dashboards load on demand (`StudentDashboard` 34.11 kB, `CollegeDashboard` 16.42 kB, `AdminDashboard` 12.06 kB, `AuthPages` 10.41 kB, `EventDetailPage` 9.84 kB, `DiscoverPage` 9.63 kB, `OrganizerDashboard` 8.05 kB, `ProfilePage` 6.09 kB).
  - **Render cold-start resilience (`frontend/src/lib/apiClient.ts`):** added `apiFetch` helper with `25s` timeout and clear user-facing cold-start wake messages.
- **Phase 10 Automated Verification Results:**
  - `pnpm typecheck`: **PASS** (frontend + backend exit 0)
  - `pnpm build`: **PASS** (code-split Vite build + backend `tsc` clean)
  - `test-phase10.mjs`: **7/7 PASS** (10 parallel concurrent budget requests capped at 2 -> `granted=2, denied=8, inFlight=0`; fail-closed DB error; XSS URL scheme block; `100ms` timeout abort; rate limiter `429` + `Retry-After`; structured `504`/`500` error handler; secret-exposure scan across 14 JS bundles)
  - `test-phase9.mjs` full live opportunity lifecycle regression: **10/10 PASS** (temp college/cert/rows/5 users cleaned up; `Tavily=1/100`, `Gemini=1/10` unchanged)
- **Live Browser QA Findings (`https://eventranker.vercel.app`, Chrome reachable, zero discovery/AI calls):**
  - `/` (Landing): **PASS** on desktop `1280×800` (3D Opportunity Compass crisp, zero fatal console errors); minor mobile (`390×844`) overlap note where compass sits directly behind CTA buttons.
  - `/discover`: **PASS** (clean layout, `Verified`, `Needs review`, `demo fixture` badges & filters).
  - `/student?demo=1` (6 tabs), `/college?demo=1` (5 tabs), `/admin?demo=1` (4 tabs): **PASS** (minor a11y note: 2 form fields missing `id`/`name` attribute).
  - **CRITICAL DEPLOYMENT FINDING (`/login`):** Live `https://eventranker.vercel.app` is still serving the **stale Phase 2 frontend bundle** (demo role-switcher text instead of Phase 3–10 live Supabase Auth UI). Pushing `main` and triggering/verifying a fresh Vercel production deploy is required so production reflects Phases 3–10.
  - Non-fatal CSP note: browser reported `eval` blocked by CSP across routes (safe; from dev/extension or third-party script).

## Phase 11A Completed (Production Deployment Correction & Final Verification)
- **Root Cause of Stale Vercel Frontend Identified:**
  - The Vercel project `eventranker` (`prj_E2fVty0z6XCSTosagaVoWZ76fSpA`) had Root Directory `.` (monorepo root) with **no root `vercel.json`**.
  - Every Git push since Phase 3 ran `pnpm run build` from `/vercel/build`, wrote the Vite bundle to `/vercel/build/frontend/dist`, and failed with `Error: [STATIC_BUILD_NO_OUT_DIR] No Output Directory named "dist" found after the Build completed`, leaving the 8-hour-old Phase 2 deployment (`eventranker-2rlh68rt9`) live.
- **Fix Applied & Verified Live:**
  - Added root [vercel.json](vercel.json) (`installCommand: pnpm install --frozen-lockfile`, `buildCommand: pnpm --filter @eventranker/frontend build`, `outputDirectory: frontend/dist`, SPA rewrites, security headers).
  - Fixed mobile (`390×844`) hero CTA readability on `LandingPage.tsx` (warm-ivory backdrop on `<lg`, no glassmorphism/blur).
  - Added explicit `id`/`name` attributes to notice inputs (`CollegeDashboard.tsx`), review note inputs (`AdminDashboard.tsx`), and grounded assistant input (`ComparisonAndAssistant.tsx`).
  - Updated site-wide demo banner copy in `Layout.tsx` from stale Phase 2 text to accurate `Tavily / Gemini manual-only · 0 calls on page load`.
  - Pushed commit `5543560` to `main`: Vercel **auto-deployed** cleanly (`dpl_DFqqkyGMGh2cjLYYP4JLLbGvHC7b`, **Ready** in `27s`, aliased to `https://eventranker.vercel.app`); Render **auto-deployed** cleanly (`uptimeSeconds: 5` on health check).
- **Verified Live Render API Matrix (`10/10 PASS`, 0 AI calls):**
  - `/api/health` (`200`), `/api/v1/events` (`200`), `/api/v1/auth/me` (`401`), `/api/v1/discovery/budget` (`401`), `/api/v1/admin/events/queue` (`401`), `/api/v1/recommendations` (`401`), `/api/v1/student/bookmarks` (`401`), `/api/v1/college/students` (`401`), `/api/v1/organizer/events` (`401`), `/api/nonexistent` (`404`).
- **Verified Live Production Browser QA (`https://eventranker.vercel.app`, Chrome, 0 credentials/API calls):**
  - `/` desktop `1280×800` & mobile `390×844`: **PASS** (3D compass crisp, mobile CTAs legible, 0 fatal errors).
  - `/login` & `/register`: **PASS** (REAL Supabase Auth forms live; Phase 2 mock dropdown gone).
  - `/forgot-password` & `/profile` (redirects to `/login?next=/profile`): **PASS**.
  - `/discover`: **PASS** (`Demo fixture fallback`, `Verified` / `Needs review` / `demo fixture` badges).
  - `/student?demo=1`, `/college?demo=1`, `/organizer?demo=1`, `/admin?demo=1`: **PASS** (0 fatal errors; 0 missing `id`/`name` warnings on College & Admin; final assistant input fixed in follow-up commit).
- **API Spend in Phase 11A:** **`0` Tavily calls, `0` Gemini calls** (cumulative: `Tavily=1/100`, `Gemini=1/10`).
- **Honest Remaining Note:** Authenticated 4-role end-to-end flows were verified live against Supabase + Express (`12/12` in Phase 8 + `10/10` in Phase 9); browser verification on `eventranker.vercel.app` was run unauthenticated/`?demo=1` without storing credentials in the browser. Ready for user approval before any live AI discovery or verification.

## Phase 11B Completed (Controlled Live Discovery & AI Verification — Awaiting Approval)
- **Deployments Confirmed Before Spend:** `49fbf80` verified **Ready** on Vercel (`eventranker-iov2b93ho`, `21s`) and **200 OK** on Render (`/api/health`). Automatic GitHub-to-Vercel and GitHub-to-Render deploys both confirmed working.
- **Controlled API Spend (Strict Limits Enforced):**
  - **Tavily:** **`2` credits spent** (2 targeted India-student queries, `maxResults: 5`); cache re-check spent **`0` credits** (`cacheHit: true`). Cumulative local ledger: **`3/100`** dev ceiling (`97` remaining; Tavily `/usage` showed `1/1000` async reporting lag before settlement, conservative estimate `997/1000` remaining).
  - **Gemini:** **`1` batched request attempted** on the `9` new pending candidates → returned **`HTTP 503`** (temporary provider overload). **Zero retries** per strict cap. Cumulative local ledger: **`2/10`** dev ceiling (`8` remaining).
- **Discovery & Dedup Results:**
  - Query 1 (`India college hackathon registration open 2026 2027 devfolio unstop hack2skill`): `discovered=5, inserted=5, merged=0`.
  - Query 2 (`coding competition innovation challenge India college students 2026 2027`): `discovered=5, inserted=4, merged=1` (duplicate `/blog/upcoming-hackathons/amp` merged).
  - Total real DB records: **`14`** (`9` new `pending` + `5` prior `needs_review`). **Public anon feed: `0` rows** (zero auto-published).
- **Deterministic Quality Triage (0 AI calls):**
  - **6 direct India event/competition pages** (recommend manual deadline check before approving):
    1. `INNOVATE INDIA - Hackathon 2026` (`unstop.com/hackathons/innovate-hackathon-2026-devharbour-1792025`)
    2. `DevHack 2026` (`unstop.com/hackathons/devhack-2026-devhost-2026-sahyadri-open-source-community-1759829`)
    3. `HACKARENA 2K26 INTER-COLLEGE HACKATHON` (`unstop.com/hackathons/hackarena-2k26-...-1652584`)
    4. `IDEATHON - Flagship Innovation Challenge - 2026` (`unstop.com/competitions/ideathon-flagship-innovation-challenge-chennai-institute-of-technology-1716460`)
    5. `GHANEX END-OF-YEAR BUILDATHON 2026` (AMP URL — verify primary URL)
    6. `MSRIT Coding Challenge - 2026` (AMP URL — verify primary URL)
  - **3 blog articles (recommend REJECT — not direct event registration pages):**
    1. `Top Upcoming Hackathons in India 2026 for Students & Beginners` (`/blog/upcoming-hackathons/amp`)
    2. `Top 10 Hackathon Platforms in India for Recruiters (2026)` (`/blog/top-hackathon-platforms`)
    3. `HackWithInfy 2027: Registration, Dates, Eligibility, Prizes` (`/blog/hackwithinfy`)
- **Ranking & Grounded Assistant Verified (0 AI calls):** deterministic scoring, `insufficient_information` eligibility when rules aren't extracted, and citation-grounded assistant (`citedCount: 3`).
- **Manual Data-Quality Cleanup Completed (0 Tavily credits, 0 Gemini requests, 0 retries):**
  - **Rejected 3 blog articles** with immutable `event_reviews` audit rows (`[MANUAL REVIEW — non-AI]`): `/blog/upcoming-hackathons`, `/blog/top-hackathon-platforms`, `/blog/hackwithinfy`.
  - **Resolved 3 non-blog AMP URLs** to canonical non-AMP URLs + updated SHA-256 `canonical_url_hash`.
  - **Authoritatively verified all 7 Unstop events via public API (`unstop.com/api/public/competition/:id`):**
    - `Interloop AI Hackathon`: **LIVE & OPEN** (`Dec 4, 2026 – Jan 10, 2027`, offline Gurgaon, ₹50,000 first prize — year span 2026–2027 is valid, NOT a mismatch!).
    - `Ghanex End-Of-Year Buildathon 2026`: `registration_closed` (reg closed Dec 14, 2026).
    - 5 finished 2026 events (`INNOVATE INDIA`, `DevHack 2026`, `HACKARENA 2K26`, `Code Crafter MSRIT`, `IDEATHON CIT`): updated to `completed`, kept unpublished.
  - **Verified 4 Devpost events via web search** (raw HTTP fetch hit `403` bot-protection; dates confirmed for Jan–Mar 2027 US in-person events; `RebelHacks 2027` flagged for `"John Doe"` placeholder — all 4 kept `needs_review`).
  - **Manually curated 6 genuinely LIVE & OPEN Indian college hackathons** (strictly `pending`, `credibility_score: null`, `verification_type: manual_unstop_api` — NO fabricated Gemini scores): `INNERVE 11` (AIT Pune), `Hackcelerate '27` (SRM Ramapuram), `KU Hackathon 2027` (Kalinga University), `UI/UX Showdown` (IIIT Bhubaneswar), `NeuraMorphix HackForge 2.0` (SRMIST Chennai), `Winter Data analytics Hackathon` (Product Space).
  - **Final DB Matrix (`TOTAL = 20`, `PUBLIC_ANON_FEED_COUNT = 0`):** `pending:registration_open=6`, `needs_review:registration_open=5`, `needs_review:registration_closed=1`, `needs_review:completed=5`, `rejected:registration_open=3`.
- **Final Phase 11B Publication Executed (0 Tavily calls, 0 Gemini calls):**
  - **Published `6` live, open Indian college hackathons** (`verification_status = 'verified'`, `credibility_score = null`, fee status explicitly marked unknown / NOT labeled free, `manually_verified: true`):
    1. `Winter Data analytics Hackathon` (Product Space, online, deadline `2026-12-27`)
    2. `INNERVE 11` (AIT Pune, offline, deadline `2026-12-31`)
    3. `Hackcelerate '27` (SRM Ramapuram Chennai, offline, deadline `2027-01-20`)
    4. `KU Hackathon 2027` (Kalinga University Raipur, hybrid, deadline `2027-01-21`)
    5. `UI/UX Showdown (D3 2026 Tech Fest)` (IIIT Bhubaneswar, online, deadline `2027-02-06`)
    6. `NeuraMorphix HackForge 2.0` (SRMIST Kattankulathur Chennai, online, deadline `2027-02-09`)
  - **Archived `#8–13`** (`lifecycle_status = 'archived'`, records retained, unpublished).
  - **Rejected `#17 RebelHacks 2027`** (confirmed `"John Doe"` placeholder text + HTTP `403`).
  - **Kept `#1 Interloop AI Hackathon` & `#14–16` US Devpost** unpublished in `needs_review`.
  - **Persisted `16 / 16` immutable moderation audit rows** in `public.audit_logs` (`event_reviews.reviewer_id` stays strictly `NOT NULL` for real `platform_admin` users — security preserved).
  - **Deterministic expired-event filter** added to `GET /api/v1/recommendations` (`backend/src/routes/v1/index.ts`, 0 AI calls).
  - **Event Detail UI fixes** (`frontend/src/pages/EventDetailPage.tsx`): live `live source` badge (replaces hardcoded `is_demo = true`), renders manual verification evidence (`fee_note`, `organizer_verified`, `verified_at`), and falls back to `canonical_url` under Source links.
  - **Live Browser & API Verification:** `GET https://eventranker-api.onrender.com/api/v1/events` returns `200`, `source=supabase_rls`, `count=6`; live `https://eventranker.vercel.app/discover` renders all 6 live events and `"INNERVE"` search filters to `1 of 6`.
- **Status:** **Phase 11B COMPLETE.** Stopped before Phase 11C.

## Phase 11C Completed (Final Production Polish & Submission Readiness)
- **Global Banner Removed (`frontend/src/components/Layout.tsx`):** completely deleted the top dark development/demo/API notice banner without replacing it with another global banner. Verification and demo labels remain strictly where contextually relevant.
- **Live Event Detail Copy Polished (`frontend/src/pages/EventDetailPage.tsx`):** live verified events now display clickable **"Official page"** links (instead of `"Demo URL"`), **"Track application"** (instead of `"Track demo application"`), and clean team-post copy, while keeping demo wording exclusively for `is_demo = true` fixtures.
- **Complete Submission Documentation Added:**
  - [docs/API.md](docs/API.md): complete REST API reference for all public, auth, discovery, verification, ranking, assistant, student, college, organizer, and admin routes.
  - [docs/PROJECT_REPORT.md](docs/PROJECT_REPORT.md): project report, iterative/Agile SDLC documentation, architecture summary, test report matrix, user guide, and live demonstration guide.
  - [README.md](README.md): refreshed professionally with live links, feature summary, clean structure, and docs index.
- **API Spend in Phase 11C:** **`0` Tavily calls, `0` Gemini calls** (cumulative: `Tavily = 3/100`, `Gemini = 2/10`).
- **Status:** **SUBMISSION READY.** All core engineering, security, deployment, curation, documentation, and verification milestones complete.

## 3. Feature Readiness Matrix
| Area | Status | Notes |
| --- | --- | --- |
| 3D Opportunity Journey landing page (`/`) | Complete | Preserved untouched; lazy-loaded `OpportunityScene` + SVG fallback |
| Public event discovery (`/discover`, `/events/:slug`) | UI complete (demo fixtures) | Backend `GET /api/v1/events` live against Supabase (0 rows currently) |
| Authentication (`/login`, `/register`) | Partial | Backend JWT/RBAC middleware ready; frontend still uses demo role preview (needs `@supabase/supabase-js`) |
| Role-based access (Student / College / Platform Admin) | Partial | Enforced in Postgres RLS (36 policies) + Express `requireRole`; no distinct `organizer` role yet |
| Real Tavily discovery & dedup | Not implemented | Keys configured in `backend/.env`; `/api/v1/discovery`, `discovery_cache`, and budget logging pending |
| AI credibility verification (Gemini) | Not implemented | Keys configured in `backend/.env`; scoring pipeline & `event_reviews` API pending |
| Recommendations & eligibility engine | Demo UI only | Client-side interactive demo ranking works; server-side profile-backed scoring pending |
| Application tracking, bookmarks, team finder | Demo UI (`localStorage`) | Persists across refresh; needs Postgres CRUD endpoints |
| College administration & notices/approvals | Demo UI (`localStorage`) | Persists across refresh; needs Postgres CRUD endpoints |
| Private certificate upload & signed URLs | Bucket ready | Storage bucket & RLS verified; Express upload/signed-URL endpoint pending |
| Super Admin / platform moderation | Demo UI (`localStorage`) | Review queue & API budget meters UI complete; `/api/v1/admin/budgets` live & protected |
| Deployment config (`vercel.json` / `render.yaml`) | Complete | Both Vercel frontend and Render free backend live & auto-deploying from `main` |

## 4. Test Results (2026-12-22)
- **`pnpm typecheck`:** PASS (frontend + backend exit 0)
- **`pnpm build`:** PASS (`index-fbgVlvZE.js` 414.29 kB / gzip 133.90 kB; lazy `OpportunityScene-CavEmKru.js` 560.00 kB / gzip 140.07 kB; backend `tsc` clean)
- **Live Backend API Smoke Tests (7/7 PASS):**
  - `GET /api/health` -> `200` (`supabase: configured`, `tavily: configured`, `gemini: configured`, `mode: demo-offline`)
  - `GET /api` -> `200`
  - `GET /api/v1/events` -> `200` (`source: supabase_rls`, `count: 0`)
  - `GET /api/v1/auth/me` (no token / bad token) -> `401` / `401`
  - `GET /api/v1/admin/budgets` (no token) -> `401`
  - `GET /api/nonexistent` -> `404`
- **Vite SPA Route HTTP Probe (9/9 PASS):** `/`, `/discover`, `/events/civic-grid-open-2027`, `/login`, `/register`, `/student`, `/college`, `/admin`, `/does-not-exist` -> all `200`.
- **Interactive Chrome DevTools E2E Re-run:** **BLOCKED** — Chrome was not running with remote debugging (`DevToolsActivePort` missing). Previous visual/scroll reviews (desktop `1280×800` & mobile `390×844`) passed with 0 app/WebGL console errors. Re-run once Chrome remote debugging is enabled.

## 5. Remaining Tasks Before Production Launch
1. Wire `@supabase/supabase-js` in frontend `/login` and `/register` (replace demo role switcher for live mode).
2. Implement `/api/v1/discovery` (Tavily free tier + `discovery_cache` + `api_usage_logs` budget enforcement + URL normalization/dedup).
3. Implement Gemini credibility verification service + human review queue API (`event_reviews`).
4. Implement Postgres-backed CRUD APIs for student applications, bookmarks, team finder, achievements, college notices, approval requests, and private 2 MB certificate upload + signed URLs.
5. Decide whether to add a separate `organizer` role to `public.user_role` enum or keep external organizers under `college_admin` / discovery.
6. Replace in-memory rate limiter with Redis/Upstash if scaling beyond one instance.
7. Run live Chrome DevTools E2E pass (with remote debugging enabled) and add deployment configs (`vercel.json` / `render.yaml`) before deploying.
