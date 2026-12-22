# EventRanker

AI-powered hackathon discovery, verification, recommendation, and college participation management platform (40-day OJT project).

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS v4, GSAP, Lucide React
- **Backend:** Node.js, Express 4, TypeScript, Helmet, CORS, Zod
- **Database & Auth:** Supabase PostgreSQL (RLS on every table), Supabase Auth, Private Storage (`certificates`)
- **Future AI & Discovery (free-tier, server-side only):** Tavily Search API, Gemini API (`gemini-2.5-flash`)

## Project Structure
```
EventRanker/
├── frontend/                  # Vite + React + TypeScript UI
├── backend/                   # Express + TypeScript API
├── supabase/migrations/       # Initial PostgreSQL schema, RLS, private bucket
├── docs/
│   ├── ARCHITECTURE.md        # API, RBAC, lifecycle, retention, dedup, budgets
│   └── DESIGN.md              # Hallmark palette, type, motion rules
├── AGENTS.md                  # Engineering & security contract
├── STATE.md                   # Live phase & verification status
├── TASKS.md                   # 40-day OJT journal roadmap
└── .env.example               # Environment variables template (no secrets)
```

## Local Setup
1. Install dependencies (uses existing `pnpm` store on `D:`):
   ```powershell
   pnpm install
   ```
2. Copy `.env.example` to `backend/.env` (and configure `frontend/.env` for `VITE_*` variables only when ready).
3. Run development servers:
   ```powershell
   pnpm dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend health: `http://localhost:4000/api/health`
4. Build & typecheck:
   ```powershell
   pnpm build
   pnpm typecheck
   ```

## Manual Configuration Required (Before Live Phase)
- Create a Supabase project and run `supabase/migrations/0001_initial_schema.sql`.
- Confirm the `certificates` storage bucket is **private** (`public = false`).
- Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` to `backend/.env`.
- Add free-tier `TAVILY_API_KEY` and `GEMINI_API_KEY` to `backend/.env` when starting discovery/verification phases.
- Leave `DEMO_MODE=true` until real credentials are configured.
