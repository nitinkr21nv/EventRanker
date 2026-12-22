# EventRanker

AI-powered hackathon discovery, verification, recommendation, and college participation management platform (40-day OJT project).

## Live Links
- **GitHub Repository:** https://github.com/nitinkr21nv/EventRanker
- **Frontend (Vercel Production):** https://eventranker.vercel.app
- **Backend (Render Blueprint Ready):** Connect `render.yaml` in Render Dashboard (`plan: free`, `autoDeploy: true`, health check `/api/health`).

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS v4, GSAP, Three.js (lazy-loaded 3D Opportunity Journey), Lucide React
- **Backend:** Node.js, Express 4, TypeScript, Helmet, CORS, Zod, rate limiter, Supabase JWT/RBAC middleware
- **Database & Auth:** Supabase PostgreSQL (17 tables, RLS enabled, 36 policies), Supabase Auth, Private Storage (`certificates`, max **2 MB**)
- **Planned AI & Discovery (free-tier, server-side only):** Tavily Search API, Gemini API (`gemini-2.5-flash`)

## Project Structure
```
EventRanker/
├── frontend/                  # Vite + React + TypeScript UI (deployed on Vercel)
│   └── vercel.json            # SPA fallback rewrites & security headers
├── backend/                   # Express + TypeScript API (Render Blueprint ready)
├── supabase/migrations/       # 0001_initial_schema.sql (17 tables, RLS, 2 MB private bucket)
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

## Render Backend Deployment (One-Time Blueprint Setup)
1. Open https://dashboard.render.com → **New +** → **Blueprint** → select `nitinkr21nv/EventRanker` (`main` branch).
2. Render reads `render.yaml` (`plan: free`, `autoDeploy: true`, `healthCheckPath: /api/health`).
3. Enter the 5 secret values from your local `backend/.env`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TAVILY_API_KEY`, `GEMINI_API_KEY`.
4. After Render deploys, copy the live backend URL (e.g. `https://eventranker-api.onrender.com`) and set `VITE_API_BASE_URL` in Vercel (`eventranker` project → Environment Variables → Production).

## Current Status & Remaining Phases
- **Completed:** Database schema + RLS + private 2 MB bucket, 3D Opportunity Journey landing page, responsive dashboards (demo fixtures with `localStorage` persistence), backend `/api/health` + `/api/v1/events` + JWT/RBAC middleware + rate limiter, GitHub repo push, Vercel production deployment.
- **Remaining:** Live `@supabase/supabase-js` Auth UI, Tavily `/api/v1/discovery` + cache/budget guards, Gemini credibility scoring & moderation API, Postgres-backed CRUD for student/college/certificate signed URLs, and Render one-time Blueprint activation.
