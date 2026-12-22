# EventRanker — Project Report, SDLC & Submission Guide

## 1. Project Overview
**EventRanker** is a full-stack, AI-assisted hackathon discovery, credibility verification, personalized recommendation, and college participation management platform built for engineering students, campus administrators, event organizers, and platform moderators.

**Live Production Endpoints:**
- Frontend: https://eventranker.vercel.app
- Backend API: https://eventranker-api.onrender.com (`/api/health`)
- Source Repository: https://github.com/nitinkr21nv/EventRanker

### Problem Statement
Students encounter fragmented, outdated, or unverified hackathon listings scattered across Unstop, Devpost, Devfolio, Hack2skill, and college portals. Colleges lack a centralized workspace to verify student participation, publish notices, and manage duty-leave requests while preserving certificates after events conclude.

### Solution
EventRanker unifies:
1. **Multi-source opportunity discovery** with canonical URL normalization, duplicate merging, and strict free-tier API budgeting.
2. **Evidence-based credibility review** combining deterministic rule checks, advisory Gemini scoring, prompt-injection guards, and mandatory human moderation.
3. **Deterministic EventRank Score & eligibility matching** grounded in real user profiles (`0` external AI calls per page load).
4. **Role-isolated dashboards** for Students, College Admins, Organizers, and Platform Admins.
5. **Private certificate storage** (`2 MB` cap, PDF/PNG/JPEG, SHA-256 integrity, `120s` signed URLs) and `ON DELETE RESTRICT` historical retention.

---

## 2. Software Development Life Cycle (SDLC)
EventRanker followed an **iterative, milestone-driven Agile SDLC**:

1. **Requirements & Architecture Planning:** Defined functional/non-functional requirements, four-role RBAC matrix, threat model, data-retention policy (`ON DELETE RESTRICT`), free-tier API budget policy (10% cumulative dev ceiling), and visual design system (`docs/DESIGN.md`, `docs/ARCHITECTURE.md`).
2. **Database Design & Security Foundation:** Authored `0001_initial_schema.sql` (17 tables, 36 RLS policies, 3 guard triggers, private `certificates` bucket) and additive `0002_auth_profiles_and_roles.sql` (`organizer` role, auto-profile signup trigger). Validated statically with `pg-query-emscripten` and verified live in Supabase PostgreSQL.
3. **Frontend & Interactive Experience:** Built responsive React + TypeScript + Tailwind CSS v4 interface with a lazy-loaded Three.js 3D Opportunity Journey landing page, route-level code splitting, and accessible keyboard/reduced-motion support.
4. **Backend API & Integration Increments:**
   - Supabase JWT authentication, RBAC, and profile onboarding.
   - Manual-only Tavily discovery, caching, and deduplication.
   - Batched Gemini advisory credibility engine with prompt-injection sanitization and Zod schema validation.
   - Deterministic recommendation engine, eligibility checker, comparison table, and grounded Q&A assistant.
   - Full CRUD routers for Student, College Admin, Organizer, and Platform Admin workspaces.
5. **Production Hardening & QA:** Atomic per-provider budget reservation, bounded upstream timeouts (`AbortSignal.timeout`), XSS URL scheme blocking (`http:`/`https:` only), rate-limiter pruning, structured JSON error logs, secret-exposure scanning, and monorepo deployment correction (`vercel.json` + `render.yaml`).
6. **Controlled Discovery, Curation & Publication:** Executed minimal live discovery, manually audited every listing against authoritative sources, rejected blog/placeholder records with audit logs, archived expired 2026 events, and published 6 live open Indian college hackathons with honest `credibility_score: null` and fee disclaimers.
7. **Deployment & Final Polish:** Removed development banners from live views, refreshed documentation, verified builds and regression suites, and confirmed automatic GitHub-to-Vercel and GitHub-to-Render deployments.

---

## 3. Architecture & Database Summary
- **Frontend (`frontend/`):** React 18, TypeScript, Vite 6, Tailwind CSS v4, GSAP, Three.js (lazy chunk), Supabase Auth client (publishable key only).
- **Backend (`backend/`):** Node.js, Express 4, TypeScript, Helmet, CORS, Zod, rate limiter, Supabase JWT verification, atomic budget reservation, `AbortSignal.timeout`.
- **Database & Storage (`supabase/migrations/`):** PostgreSQL with RLS on all 17 public tables, 36 policies, security guard triggers preventing privilege escalation, `ON DELETE RESTRICT` on historical records, and private `certificates` bucket (`public: false`, `2 MB` max).
- See [docs/ARCHITECTURE.md](ARCHITECTURE.md) and [docs/API.md](API.md) for full schemas, policies, and endpoints.

---

## 4. Test Report Summary

| Suite | Scope | Result | External AI Calls |
| --- | --- | --- | --- |
| SQL Parser & RLS Verification | `0001` (153 stmts) + `0002` (11 stmts) + 17/17 RLS live | **PASS** | 0 |
| Auth, RLS, RBAC & Escalation E2E | Multi-account signup, login, profile persistence, privilege block | **14 / 14 PASS** | 0 |
| Discovery, Cache & Budget | URL normalization, dedup, cache hit (`0` credits), budget guard | **11 / 11 PASS** | 1 Tavily credit |
| Gemini Verification & Moderation | Prompt-injection guard, Zod validation, cache hit, `401` guards | **12 / 12 PASS** | 1 Gemini req |
| Ranking, Eligibility & Assistant | Deterministic scoring, eligibility states, citations | **10 / 10 PASS** | 0 |
| Student/College CRUD & Cert Security | `>2MB` block, MIME block, spoofed path `403`, isolation | **11 / 11 PASS** | 0 |
| Organizer 4-Role E2E | Ownership, self-approval block, admin queue, publish | **12 / 12 PASS** | 0 |
| Full Opportunity Lifecycle E2E | Submit → approve → recommend → bookmark → notice → leave → 2MB PDF cert | **10 / 10 PASS** | 0 |
| Production Hardening Suite | 10-way concurrent budget cap, fail-closed DB, XSS URL block, `100ms` timeout, `429` limiter, `504`/`500` handler, secret scan | **7 / 7 PASS** | 0 |
| Live Render API Matrix | `/api/health`, `/api/v1/events`, protected `401` guards, `404` | **10 / 10 PASS** | 0 |
| Production Browser Verification | Desktop `1280×800`, mobile `390×844`, `/discover` live 6 events, search filter, auth routes, 4 role workspaces | **PASS** (0 fatal errors) | 0 |

**Cumulative External API Consumption:** `Tavily = 3 / 100` dev ceiling (`~997 / 1000` plan remaining); `Gemini = 2 / 10` dev ceiling (`8` remaining).

---

## 5. User Guide
1. **Students:** Register at `/register`, verify email, complete onboarding at `/profile` (skills, interests, preferred modes), browse verified hackathons at `/discover`, inspect official evidence and links at `/events/:slug`, and manage bookmarks, applications, teams, achievements, notices, approvals, and private 2 MB certificates at `/student`.
2. **College Admins (`/college`):** Manage authorized students within their own college tenant, publish campus notices, and approve/reject student duty-leave requests.
3. **Organizers (`/organizer`):** Submit hackathons (forced to `pending`), track owned moderation status, and view review notes. Self-approval is blocked by Postgres triggers.
4. **Platform Admins (`/admin`):** Monitor the verification queue, review advisory AI/manual evidence, approve/reject/hold listings (audit trail persisted), and monitor API quota usage.

---

## 6. Live Demonstration Guide
1. Open `https://eventranker.vercel.app` and scroll briefly through the 3D Opportunity Journey (use **Static view** button to show accessibility fallback).
2. Click **Explore Hackathons** (`/discover`): show the **6 live, manually verified Indian college hackathons** loaded from Supabase RLS, test live search (`"INNERVE"`), mode filters, and open an Event Detail page (`/events/innerve-11-cf612df3`) to show official Unstop link and manual verification evidence (no fabricated AI scores).
3. Show `/login` and `/register` (real Supabase Auth) or open `?demo=1` preview tabs (`/student?demo=1`, `/college?demo=1`, `/organizer?demo=1`, `/admin?demo=1`) to demonstrate dashboards cleanly without exposing personal credentials.
4. Show `https://eventranker-api.onrender.com/api/health` (`200 OK`) and `/api/v1/events` (`count: 6`).
