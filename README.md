# EventRanker

Full-stack hackathon discovery, credibility verification, personalized recommendation, and college participation management platform.

## Production Links
- **Frontend (Vercel):** https://eventranker.vercel.app
- **Backend API (Render):** https://eventranker-api.onrender.com
  - Health Check: https://eventranker-api.onrender.com/api/health
  - Public Verified Events (RLS): https://eventranker-api.onrender.com/api/v1/events
- **GitHub Repository:** https://github.com/nitinkr21nv/EventRanker

Both **Vercel** (`vercel.json`) and **Render** (`render.yaml`) auto-deploy from the `main` branch.

## Key Features
- **3D Opportunity Journey Landing Page:** Lazy-loaded Three.js & GSAP experience with adaptive resolution, reduced-motion support, and static SVG fallback.
- **Verified Opportunity Discovery:** Live catalog backed by Supabase PostgreSQL RLS with search, mode/lifecycle/verification filters, source attribution, and canonical URL deduplication.
- **Evidence-Based Credibility & Moderation:** Deterministic rule checks, manual verification workflow, advisory Gemini scoring (`gemini-2.5-flash`) with prompt-injection guards, Zod schema validation, and immutable moderation audit logs.
- **Deterministic Recommendations & Grounded Assistant:** Profile-based `EventRank Score` (`0–100`), explicit eligibility states (`eligible`, `ineligible`, `insufficient_information`), automatic exclusion of expired/closed events, comparison view, and retrieval-grounded Q&A (`0` AI calls on page load).
- **Four Role-Isolated Workspaces:**
  - **Student (`/student`):** Recommendations, bookmarks, applications, team finder, achievements, notices, leave requests, and private **2 MB** certificate storage (`120s` signed URLs).
  - **College Admin (`/college`):** Same-college student authorization, notices, approval decisions, and participation analytics.
  - **Organizer (`/organizer`):** Event submission (`pending` only), editing (re-verification trigger on verified changes), and moderation history.
  - **Platform Admin (`/admin`):** Verification queue, moderation actions, audit trail, and atomic API budget monitoring.

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS v4, GSAP, Three.js, Lucide React
- **Backend:** Node.js, Express 4, TypeScript, Helmet, CORS, Zod, rate limiter, Supabase JWT/RBAC middleware
- **Database & Storage:** Supabase PostgreSQL (17 tables, 36 RLS policies, guard triggers), Supabase Auth, Private Storage (`certificates`, max 2 MB)
- **Discovery & AI (server-side, manual-only):** Tavily Search API, Gemini API (`gemini-2.5-flash`)

## Project Structure
```text
EventRanker/
├── vercel.json                # Root Vercel monorepo config (builds frontend -> frontend/dist)
├── render.yaml                # Render free-tier Blueprint (autoDeploy from main)
├── frontend/                  # React + TypeScript + Vite UI
├── backend/                   # Express + TypeScript API
├── supabase/migrations/       # 0001_initial_schema.sql, 0002_auth_profiles_and_roles.sql
├── docs/
│   ├── ARCHITECTURE.md        # System architecture, DB schema, RLS, retention, budgets
│   ├── API.md                 # Complete REST API reference
│   ├── DESIGN.md              # Visual identity, typography, motion tokens
│   └── PROJECT_REPORT.md      # Project report, SDLC, test report, user & demo guides
├── AGENTS.md                  # Engineering & security contract
├── STATE.md                   # Production status & audit log
└── .env.example               # Environment variables template (no secrets)
```

## Local Setup
1. Install dependencies (uses `pnpm` workspace):
   ```powershell
   pnpm install
   ```
2. Copy `.env.example` to `backend/.env` and configure `frontend/.env` with public `VITE_*` variables only (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`). Never commit `.env` files or expose server secrets to the browser.
3. Run development servers:
   ```powershell
   pnpm dev
   ```
4. Verify types and production builds:
   ```powershell
   pnpm typecheck
   pnpm build
   ```

## Documentation
- [Architecture & Database Schema](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Project Report, SDLC, Test Report & Demo Guide](docs/PROJECT_REPORT.md)
- [Design System](docs/DESIGN.md)
- [Project State](STATE.md)

