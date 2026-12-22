# EventRanker — 40-Day OJT Roadmap & Task Tracker

## Phase 1 · Days 1–5: Foundation & Architecture
- [x] Inspect workspace and verify installed tools without reinstalling software.
- [x] Set up pnpm monorepo (`frontend`, `backend`, `supabase`, `docs`) on drive `D:`.
- [x] Scaffold React + TypeScript + Vite + Tailwind CSS v4 + GSAP foundation UI.
- [x] Scaffold Node.js + Express + TypeScript API with `GET /api/health`.
- [x] Design PostgreSQL schema, RLS policies, event lifecycle, dedup keys, and private certificate storage (`0001_initial_schema.sql`).
- [x] Write `AGENTS.md`, `README.md`, `STATE.md`, `TASKS.md`, `.env.example`, `docs/ARCHITECTURE.md`, and `docs/DESIGN.md`.
- [x] Run initial frontend build and backend health check. *(Verified: `pnpm typecheck`, `pnpm build`, and `GET /api/health` -> 200 OK `demo-offline`)*

## Phase 2 · Days 6–12: Responsive Frontend, Auth Prep & Core Catalog
- [x] Verify Supabase connection, 17/17 tables, RLS status, and private 2 MB `certificates` bucket.
- [x] Build premium responsive frontend (Landing + GSAP Verification Ledger, Discover, Event Details, Login/Register, Student, College, Admin dashboards, 404).
- [x] Browser review at desktop (1280×800), tablet (768×1024), and mobile (390×844) + fix all reported layout/console issues.
- [x] Rename `frontend/.env` keys to `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (verified).
- [x] Implement live Supabase Auth (signup/login/logout/email verification/password recovery/persistent sessions) and JWT verification middleware in Express.
- [x] Implement Express role guards (`student`, `college_admin`, `organizer`, `platform_admin`), `PATCH /api/v1/profile`, `/profile` onboarding page, and `ProtectedRoute`.
- [x] Execute additive migration `supabase/migrations/0002_auth_profiles_and_roles.sql` in Supabase SQL Editor (`organizer` role, `onboarding_completed`, `on_auth_user_created` trigger, 17/17 RLS tables verified).
- [x] Run multi-account live E2E auth/RLS/RBAC/escalation test suite (`14/14 PASS`, temporary test accounts cleaned up).

## Phase 3 · Days 13–19: Multi-Source Discovery & Duplicate Prevention
- [x] Implement `discovery_cache` and hard free-tier budget guardrails (`api_usage_logs`, 10% dev ceiling = 100/1000 Tavily credits, 0 Gemini calls).
- [x] Integrate Tavily Search API (server-side only, manual trigger only) for Unstop, Devpost, Devfolio, Hack2skill, and college websites.
- [x] Implement URL normalization, `canonical_url_hash`, `dedup_fingerprint`, expired-deadline handling, and `event_source_links` merging.
- [x] Connect Discover page to live `GET /api/v1/events` with clear verified/pending/demo labels (zero API calls on page visit).
- [x] Verify discovery, cache hit (0 credits), deduplication, and budget tracking (`11/11 PASS`, `1` live Tavily credit spent).

## Phase 4 · Days 20–25: AI Credibility Verification & Human Review
- [x] Integrate Gemini free-tier API (`gemini-2.5-flash`) for batched, structured credibility scoring with prompt-injection guards and rule-based warnings.
- [x] Route uncertain/AI-assessed events strictly to `needs_review` (advisory only; never auto-publish).
- [x] Add `platform_admin` moderation & audit API (`queue`, `verify/batch`, `events/:id/review` -> `event_reviews`, `reviews`).
- [x] Verify 7-day content-hash caching, Zod validation, `401` auth guards, clean public feed, and cumulative budgets (`12/12 PASS`, `1` Gemini request, `0` Tavily calls).

## Phase 5 · Days 26–30: Recommendation Engine, Eligibility & Live Admin Moderation
- [x] Connect `AdminDashboard.tsx` to live moderation queue, approve/hold/reject actions, audit log (`event_reviews`), and API budget ledger.
- [x] Implement deterministic `EventRank Score` (`0..100`), eligibility checker (`eligible` / `ineligible` / `insufficient_information`), and local grounded assistant (`rankingEngine.ts`).
- [x] Add `GET /api/v1/recommendations` and `POST /api/v1/assistant/query` (`0` AI calls).
- [x] Verify ranking, eligibility, grounded assistant, auth guards, and zero new API spend (`10/10 PASS`).
- [x] Wire live Postgres CRUD for bookmarks, applications, team finder, achievements, college notices/approvals, and private 2 MB certificate upload/signed URLs (Phase 7, `11/11 PASS`).
- [x] Connect `EventDetailPage.tsx` to live `GET /api/v1/events/:slug`, add Opportunity Comparison (up to 3), and wire Grounded Assistant in `StudentDashboard.tsx`.

## Phase 6 · Days 31–35: Organizer, College & Admin Dashboards
- [x] Build Organizer API (`organizer.ts`) & `OrganizerDashboard.tsx` (`/organizer`, ownership-checked moderation history, cannot self-approve).
- [x] Connect Organizer submissions to Platform Admin moderation queue & `event_reviews` audit trail.
- [x] Verify complete 4-role live E2E workflow (`student`, `college_admin`, `organizer`, `platform_admin` — `12/12 PASS`, `0` new API spend).
- [x] Switch remaining individual `StudentDashboard` & `CollegeDashboard` tabs to live APIs when authenticated (`LiveStudentDashboard.tsx`, `LiveCollegeDashboard.tsx` — zero silent demo fallback).
- [x] Verify full opportunity lifecycle E2E including real private 2 MB certificate upload/signed URL & cross-college notice isolation (`10/10 PASS`, `0` new API spend).

## Phase 7 · Days 36–40: Hardening, UI Review, Testing & Submission
- [x] Verify security hygiene (atomic budget reservation, timeouts, XSS URL checks, rate-limiter pruning, structured JSON logs, secret scan — `7/7 PASS`).
- [x] Optimize frontend bundle via route-level `React.lazy` code splitting (`-109 kB` initial JS chunk) and add Render cold-start `apiFetch` helper.
- [x] Re-run full live opportunity lifecycle E2E regression (`10/10 PASS`, `0` new API spend, temp data cleaned up).
- [x] Fix stale Vercel deployment via root `vercel.json`, verify auto-deploy from `main` for both Vercel & Render, and verify live production routes in Chrome (Phase 11A).
- [x] Fix mobile hero CTA readability, form `id`/`name` attributes, and stale Phase 2 banner text.
- [x] Run Phase 11B controlled discovery (`2` Tavily credits, `1` duplicate merged, `0` cache-hit credits) + `1` Gemini batch attempt (`503`, 0 retries); keep all `14` real events out of public feed (`anon=0`) awaiting approval.
- [x] Complete Phase 11B manual moderation cleanup (`3` blog articles rejected with `event_reviews` audit rows, `3` AMP URLs normalized, `6` expired/closed statuses corrected, `6` genuine live open Indian hackathons added as unpublished `pending` with `credibility_score: null`, `0` Tavily / `0` Gemini calls).
- [x] Final Phase 11B publication: published `#2–7` (6 live open Indian hackathons, `aiScore=null`, fee status unconfirmed), archived `#8–13`, rejected `#17 RebelHacks`, kept `#1` & `#14–16` in `needs_review`, logged `16/16` audit rows in `audit_logs`, added deterministic expired-event filter on `/recommendations`, fixed `EventDetailPage` live badge/evidence/source fallback, and verified live `/discover` (`6/6` real events, `0` Tavily / `0` Gemini calls).
- [x] Phase 11C final polish: removed global top banner from `Layout.tsx`, polished live copy on `EventDetailPage.tsx`, added `docs/API.md` & `docs/PROJECT_REPORT.md`, refreshed `README.md`, ran `typecheck`/`build`/regression tests, and confirmed live Vercel & Render auto-deployments (`0` Tavily / `0` Gemini calls).
- [ ] Optional post-submission: run interactive authenticated walkthrough using personal production credentials when desired.
