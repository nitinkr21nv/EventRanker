# EventRanker

AI-powered hackathon discovery, verification, recommendation, and college participation management platform (40-day OJT project).

## Live Links (Verified)
- **GitHub Repository:** https://github.com/nitinkr21nv/EventRanker
- **Frontend (Vercel Production):** https://eventranker.vercel.app
- **Backend API (Render Free Tier):** https://eventranker-api.onrender.com
  - Health check: https://eventranker-api.onrender.com/api/health
  - Public verified events (RLS, **6 live open Indian hackathons**): https://eventranker-api.onrender.com/api/v1/events

Both **Vercel** and **Render** auto-deploy on pushes to `main` (`render.yaml` Blueprint + Vercel Git integration).

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS v4, GSAP, Three.js (lazy-loaded 3D Opportunity Journey), Lucide React
- **Backend:** Node.js, Express 4, TypeScript, Helmet, CORS, Zod, rate limiter, Supabase JWT/RBAC middleware
- **Database & Auth:** Supabase PostgreSQL (17 tables, RLS enabled, 36 policies), Supabase Auth, Private Storage (`certificates`, max **2 MB**)
- **Planned AI & Discovery (free-tier, server-side only):** Tavily Search API, Gemini API (`gemini-2.5-flash`)

## Project Structure
```
EventRanker/
├── vercel.json                # Root Vercel monorepo config (builds frontend -> frontend/dist)
├── frontend/                  # Vite + React + TypeScript UI (Vercel)
│   └── vercel.json            # SPA fallback rewrites & security headers
├── backend/                   # Express + TypeScript API (Render)
├── supabase/migrations/       # 0001_initial_schema.sql + 0002_auth_profiles_and_roles.sql
├── render.yaml                # Render free-tier Blueprint (autoDeploy from main)
├── docs/
│   ├── ARCHITECTURE.md        # API, RBAC, lifecycle, retention, dedup, budgets
│   └── DESIGN.md              # Hallmark palette, type, motion rules
├── AGENTS.md                  # Engineering & security contract
├── STATE.md                   # Live deployment & audit status
├── TASKS.md                   # 40-day OJT journal roadmap
└── .env.example               # Environment variables template (no secrets)
```

## Local Setup
1. Install dependencies (uses `pnpm` store on `D:`):
   ```powershell
   pnpm install
   ```
2. Copy `.env.example` to `backend/.env` and configure `frontend/.env` with **public `VITE_*` variables only** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`).
3. Run development servers:
   ```powershell
   pnpm dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend health: `http://localhost:4000/api/health`
4. Build & typecheck:
   ```powershell
   pnpm typecheck
   pnpm build
   ```

## Current Status & Remaining Phases
- **Completed:** Database schema + RLS + private 2 MB bucket, 3D Opportunity Journey landing page, responsive dashboards (demo fixtures with `localStorage` persistence), backend `/api/health` + `/api/v1/events` + JWT/RBAC middleware + rate limiter, GitHub repo push, live Vercel frontend, and live Render backend connected via CORS & `VITE_API_BASE_URL`.
- **Remaining:** Live `@supabase/supabase-js` Auth UI, Tavily `/api/v1/discovery` + cache/budget guards, Gemini credibility scoring & moderation API, and Postgres-backed CRUD for student/college/certificate signed URLs.
