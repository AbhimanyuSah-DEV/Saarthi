# Saarthi — *Har Kadam Aapke Saath*

Citizen-first, multilingual (English / हिन्दी / मराठी) companion for **discovering public welfare schemes you may qualify for,
collecting documents once, preparing applications and tracking outcomes**, with a context-aware AI assistant and two-way voice.
Built for the Root Probe hackathon (15 Dec 2026) from `Saarthi_Complete_Product_and_Development_Blueprint.pdf`.

> **Independent platform.** Saarthi is *not* a government portal and makes no official decisions. It never guarantees eligibility
> or approval. All data in this build is **synthetic demo data**; AI, government submission and messaging providers are
> **mock/sandbox adapters** and are labelled as such in the UI.

Docs: [PRD.md](PRD.md) · [Plan.md](Plan.md) · [docs/tech-stack.md](docs/tech-stack.md) · [docs/CONTRACT.md](docs/CONTRACT.md) (architecture & ownership)

## Quick start
```bash
npm install --legacy-peer-deps   # vitest peer range vs @types/node; harmless
npm run dev                      # http://localhost:3000
npm test                         # eligibility engine + service unit tests
npm run typecheck && npm run build
```
Node 20+ recommended. No environment variables are required (see `.env.example`; placeholders only).

## Demo
Sign in from **/login → Demo accounts** (all synthetic): **Ramesh Patil** (farmer, Marathi, fresh profile), **Savitri Deshmukh**
(senior, Hindi, pre-filled), **Priya Patil** (trusted family), **Demo Operator**, **Demo Administrator**, **Demo Officer** (sandbox only).
OTP in demo mode is shown on screen (no SMS provider is connected). **Reset demo** is on `/support`.

Judge narrative: choose Marathi → voice onboarding → *may qualify* matches with dated evidence → bulk document upload (one file has
a name mismatch) → AI-assisted application → preview, read-aloud, explicit consent → **Sandbox** submission with a `DEMO-` receipt →
simulated correction notice → AI explains and prepares a linked revised version → admin root-cause analytics.

## Architecture (frontend-first, backend-ready)
- **Next.js 16 (App Router) + TypeScript + Tailwind v4**, client-rendered app screens, Zustand stores persisted to `localStorage`
  (synthetic data only), Zod validation, Recharts, Vitest.
- **Deterministic eligibility engine** (`lib/eligibility`) — pure TS, three-valued (MET / UNMET / UNKNOWN), evidence with source + date.
  *AI explains; it never decides.*
- **Service layer** (`services/*`) over the stores: swap for Supabase / Gemini / gov adapters without UI changes
  (see the migration table in `Plan.md` §4).
- **i18n** custom typed dictionary (`lib/i18n`), per-feature message files.
- **Voice** via the browser Web Speech API (`lib/voice`), always with a text fallback; no audio is stored.

## Known limitations (be honest in the demo)
- **Scheme data is unverified.** The 15 seeded schemes were drafted from public summaries on 15 Dec 2026 and are flagged
  *"Demo data: verify against the official guideline"*. Criteria, amounts and income limits must be checked against primary
  official sources before any real use (`data/schemes.seed.ts`).
- AI is a deterministic **Demo AI (offline)**; no LLM key is connected. Document "reading" is synthetic and never called verification.
- Government submission is **Sandbox/Handoff only**; live API Setu / DigiLocker / department integrations need approved access.
- SMS / WhatsApp / email / push are **simulated** (in-app notifications are real). No provider credentials are configured.
- Auth, storage and RLS are mocked client-side; a real deployment needs Supabase Auth (httpOnly cookies) + RLS + private storage.
- Photography is cropped from the low-resolution reference concepts in the PDF; replace with licensed assets for production.
- Marathi/Hindi speech recognition depends on browser support (best on Chrome); text input is always available.
