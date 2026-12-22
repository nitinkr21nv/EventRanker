# EventRanker — Agent & Engineering Contract

## Project Rules
- Keep all project files, dependencies, and caches on drive `D:`. Use `pnpm` (store at `D:\Agent\Data\pnpm\store\v10`).
- Stack: React + TypeScript + Vite + Tailwind CSS v4 + GSAP (frontend); Node.js + Express + TypeScript (backend); Supabase PostgreSQL + Auth + private Storage (database); Tavily & Gemini free-tier APIs (server-side only).
- Never commit `.env` files or expose `SUPABASE_SERVICE_ROLE_KEY`, `TAVILY_API_KEY`, or `GEMINI_API_KEY` to the browser.
- Never fabricate verified hackathon listings, metrics, testimonials, or test results. Demo records must carry `is_demo = true` and clear UI labeling.

## Security & Database Rules
- Enable Row-Level Security (RLS) on every public Postgres table.
- Keep `certificates` storage bucket private (`public = false`) and serve files only through short-lived signed URLs after verifying ownership or same-college admin / platform admin role.
- Use `ON DELETE RESTRICT` on events/participations/certificates so archiving never destroys student history.
- Always check `discovery_cache` and enforce daily/monthly free-tier API budgets before calling Tavily or Gemini.

## UI & Motion Rules
- Follow [docs/DESIGN.md](docs/DESIGN.md): deep forest green, warm ivory, restrained lime accents, editorial typography (`Instrument Serif` + `Plus Jakarta Sans`).
- No purple gradients, glassmorphism, emoji icons, `transition: all`, or `100vw`.
- All GSAP code must use `useGSAP` with `scope` and `gsap.matchMedia()` for `prefers-reduced-motion`.

## Verification Rules
- Run `pnpm build` and `pnpm typecheck` after structural changes.
- Verify backend `/api/health` before claiming backend readiness.
- Update `STATE.md` and `TASKS.md` at the end of every phase.
