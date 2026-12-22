# EventRanker — Design Direction (Hallmark Plan)

## Palette Tokens
- **Deep Forest Green (Structure & Authority)**
  - `--bg-forest`: `#102820`
  - `--bg-forest-deep`: `#0b1d17`
  - `--bg-forest-soft`: `#17382d`
- **Warm Ivory (Editorial Reading Canvas)**
  - `--bg-ivory`: `#f5f1e8`
  - `--bg-paper`: `#fbf9f4`
  - `--bg-sand`: `#ece6d8`
- **Restrained Lime Accent (Primary Action & Live Signal Only)**
  - `--accent-lime`: `#c3dd4b`
  - `--accent-lime-hover`: `#d1e764`
  - `--accent-lime-ink`: `#102820` (high-contrast dark ink on lime)

## Typography
- **Display**: `Instrument Serif` (regular, restrained tracking `-0.015em`).
- **Body / UI**: `Plus Jakarta Sans` (16px base, `1.55` line height).
- **Technical metadata only**: `JetBrains Mono` (endpoints, runtime mode, indices).

## Layout & Craft Floor
- Capped, centered container (`1200px`).
- `overflow-x: clip` on `html` and `body`; never `100vw`.
- All colors and fonts declared as `:root` tokens.
- Instant `:focus-visible` outlines on every interactive element.
- No purple gradients, no glassmorphism, no emoji icons, no card-inside-card clutter, no invented stats or fake verified event listings.

## Motion (GSAP)
- Use `useGSAP()` with `scope` and `gsap.matchMedia()`.
- Animate only `transform` and `opacity`/`autoAlpha`.
- Short, purposeful entrance timings (`0.55s–0.7s`, `power2.out`) with automatic bypass when `prefers-reduced-motion: reduce`.
