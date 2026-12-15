# Saarthi — Tech stack decision

The PDF proposes a stack but says these are *recommendations*. This records what was weighed for the actual constraints
(1-day hackathon, frontend-first, mock-backed, 3 languages, voice, accessibility, later real backend).

| Concern | Choice | Why / alternatives considered |
|---|---|---|
| Framework | **Next.js (App Router) + React + TypeScript** | Server-side secrets are a hard requirement (LLM key, Supabase service role, gov adapters): Next route handlers/server actions give that with no second service, and Vercel deploy is one click. Public pages (landing, scheme catalogue) benefit from SSR/SEO and fast first paint on low-end phones. *Vite SPA* would be a little simpler today (no hydration concerns) but needs a separate backend/edge layer later, i.e. a rewrite of the API boundary. *Remix/SvelteKit/Astro*: less ecosystem for the a11y/i18n/voice tooling and unfamiliar to most hackathon teams. |
| Rendering strategy | Client components for app screens; no `cacheComponents` | The app is stateful and localStorage-backed in demo mode; persisted stores rehydrate after mount to avoid hydration mismatches. Public marketing pages stay mostly static. |
| Styling | **Tailwind CSS v4 + CSS-variable tokens** | Design tokens (PDF §03) map 1:1 to `@theme`; Easy/Standard mode and text-size scale are driven by root CSS variables, so one component set serves both modes. No heavy component library: we need full control of 48 px targets, focus rings, Devanagari typography and the bespoke look from the references. |
| State | **Zustand (+ `persist`)** | Tiny, no provider tree, trivially swappable for server state later. Persisted stores hold SYNTHETIC demo data only. A `services/` layer isolates the UI from storage so Supabase can replace it. *Redux/RTK, Jotai*: more ceremony for no gain here. *TanStack Query*: add when real network calls exist. |
| Validation | **Zod** | One schema validates forms, AI patches (untrusted output) and future API payloads; shared client/server. |
| i18n | **Custom typed dictionary (en/hi/mr)** | Language must switch instantly with no route change and no data loss (acceptance test). `next-intl` adds locale routing we don't want. Per-namespace message files avoid merge conflicts. |
| Voice | **Browser Web Speech API** (`hi-IN`, `mr-IN`, `en-IN`) behind `lib/voice/speech.ts` | Zero cost/keys for the demo; always paired with text fallback. Provider adapter (Google/Azure/Sarvam STT/TTS) can replace it when browser support is insufficient. |
| AI | **Mock adapter now; Gemini (server-side) later** behind `services/ai` | Deterministic eligibility engine decides; AI only explains/extracts/proposes schema-validated patches. |
| Backend (later) | **Supabase** (Postgres + Auth + private Storage + RLS) | Matches the data model (§17): RLS for per-user/grant isolation, signed URLs, OTP auth. |
| Charts | **Recharts** | Enough for funnel/bars/donut; restrained styling to match Reference C. |
| Icons | **lucide-react** | Consistent, tree-shakeable, always paired with text labels. |
| Tests | **Vitest** (engine/unit) now; **Playwright + axe** recommended for E2E/a11y | Eligibility is pure TS so it is cheap to test exhaustively. |
| Hosting | **Vercel** | Zero-config for Next.js; env-flag driven mock vs live adapters. |

## Decision
Keep Next.js + TypeScript + Tailwind + Zustand + Zod + Vitest. The deciding factors are *server-side secrets later without
re-architecture* and *SSR for the public catalogue*, both PDF requirements. Revisit only if a pure-SPA demo is the sole goal.
