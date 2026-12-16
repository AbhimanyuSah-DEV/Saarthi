# Saarthi — *Har Kadam Aapke Saath*

Citizen-first, multilingual (**English / हिन्दी / मराठी**) welfare assistance platform for **discovering public welfare schemes, completing adaptive onboarding, collecting reusable documents with Gemini Document Intelligence, preparing & auditing applications, submitting into a persistent Government Sandbox, tracking delays & corrections, and diagnosing systemic barriers**, developed for **CyberStrike 2026 — Root Probe Hackathon**.

> **Note:** Saarthi operates using `GOV_ADAPTER_MODE=sandbox` for application tracking and submissions. No actual Aadhaar verification, DigiLocker connection, real portal credentials, or bank/SMS external transmissions occur without authorized credentials.

---

## Architecture

- **Frontend:** Next.js 16.5.1 (App Router), React 19, TypeScript, Tailwind v4, Zustand (hydrated from server APIs with offline resilience), Zod, Recharts, Web Speech API voice assistance.
- **API & Server Layer:** 49 Next.js Route Handlers (`app/api/**`) enforcing Zod input validation, httpOnly HMAC-signed session cookies (`saarthi_session`) + Supabase JWT support, server-derived actor identity, role-based access control, consent-scoped `AccessGrant` verification, optimistic draft concurrency, consent invalidation on edits, and idempotent submission keys.
- **Database & Storage:**
  - **PostgreSQL / Supabase migrations:** Full normalized 78-table schema, RLS policies, private `saarthi-documents` bucket policies, transactional RPC, and seed SQL in [supabase/migrations/202612150001_saarthi_schema.sql](supabase/migrations/202612150001_saarthi_schema.sql), [supabase/migrations/202612150002_rls_and_storage.sql](supabase/migrations/202612150002_rls_and_storage.sql), and [supabase/seed/seed.sql](supabase/seed/seed.sql).
  - **Local Development Adapter:** Built-in persistent Node SQLite (`server/db/local-sqlite.ts`, 26 runtime tables at `.saarthi-local/saarthi.db`) + private filesystem storage (`.saarthi-local/storage/`) with HMAC-signed time-limited download tokens (`server/storage/private-files.ts`) — automatically active when `SUPABASE_SERVICE_ROLE_KEY` is not yet configured.
  - **Supabase Auth:** Connected via `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `ANON_KEY`).
- **Gemini AI Orchestration (`server/ai/`):** Server-side Gemini integration using `GEMINI_API_KEY` + configurable `GEMINI_MODEL` (default `gemini-3.5-flash-lite`), timeouts, retries with backoff, strict Zod structured output validation, allowlisted AI tools, sensitive-data masking, prompt-injection & fabrication guardrails, and honest `demo-fallback` mode when unavailable.
- **Government Service Abstraction (`server/gov/`):** `GovernmentServiceProvider` interface (`provider.ts`) with persistent DB-backed `SandboxGovernmentProvider` (`sandbox-provider.ts`) and catalogue version sync.

---

## Quick Start, Setup & Commands

### 1. Environment Variables
Copy `.env.example` to `.env` and configure:
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`) — Supabase public client key
- `SUPABASE_SERVICE_ROLE_KEY` — Server-only Supabase service role key *(optional locally; SQLite + local private storage fallback is used until supplied)*
- `GEMINI_API_KEY` — Server-only Google Gemini API key *(optional; falls back cleanly to deterministic Demo AI when absent)*
- `GEMINI_MODEL` — e.g. `gemini-3.5-flash-lite`
- `SAARTHI_SESSION_SECRET` — Recommended 32+ char server cookie secret in production
- `GOV_ADAPTER_MODE=sandbox`

Check live readiness (safe, no secrets exposed) at `GET /api/health`.

### 2. Install, Migrate / Seed, Test & Build
```bash
npm install                      # install dependencies (Node 22.x recommended)
npm run seed:demo                # initialize & seed local SQLite runtime DB + 76 schemes + 8 demo personas
npm run seed:reset               # reset demo workspace only (preserves non-demo accounts)

npm run typecheck                # TypeScript strict check
npm run lint                     # ESLint check
npm test                         # run all 28 Vitest suites (unit, eligibility, AI, backend/security integration)
npm run build                    # Next.js production build
npm run start                    # start production server on http://localhost:3000 (or `npm run dev` for dev)
```

To apply the PostgreSQL DDL & RLS migrations to a hosted Supabase database:
Run `supabase/migrations/202612150001_saarthi_schema.sql`, `supabase/migrations/202612150002_rls_and_storage.sql`, and `supabase/seed/seed.sql` via `supabase db push` or the Supabase SQL Editor.

### 3. Deploying to Vercel

1. **Import the Git repository** on [Vercel](https://vercel.com/new) (Framework Preset: **Next.js** — configured in `vercel.json`, Node.js **`>=22`** in `package.json` `engines.node`).
2. **Add Environment Variables** in Vercel **Project Settings → Environment Variables**:
   - `GEMINI_API_KEY` *(server-only; required for live Gemini chat, voice & document extraction)*
   - `GEMINI_MODEL` *(optional; defaults to `gemini-3.5-flash-lite`)*
   - `SAARTHI_SESSION_SECRET` *(32+ random characters for `saarthi_session` httpOnly cookies across serverless instances)*
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `SUPABASE_SERVICE_ROLE_KEY` *(recommended for persistent multi-instance storage; if omitted on Vercel, SQLite & private files automatically use `/tmp/saarthi-local` per warm serverless instance)*
   - `GOV_ADAPTER_MODE=sandbox`
3. **Deploy** (`npm install` and `npm run build` run automatically), then verify `https://<your-deployment>.vercel.app/api/health`.
4. **Supabase Auth Redirect URLs**: Add `https://<your-deployment>.vercel.app/**` under Supabase **Authentication → URL Configuration → Redirect URLs**.

---

## Demo Access & Personas

Open `/login` → **Demo accounts** (shared demo password for email/password login: `Demo@2026`; phone/OTP in demo mode uses fixed `123456` with no live SMS):

1. **Ramesh Patil** (`demo-ramesh`, citizen / farmer, Marathi) — fresh profile for voice onboarding & new applications
2. **Savitri Deshmukh** (`demo-savitri`, citizen / senior widow, Hindi) — pre-filled profile, 26 scheme matches, seeded income certificate
3. **Priya Patil** (`demo-priya`, citizen / trusted family member, English) — demonstrates consent-scoped family assistance
4. **Aarav Kulkarni** (`demo-aarav`, citizen / student, English) — scholarship discovery & partial profile
5. **Sunita Jadhav** (`demo-sunita`, citizen / rural woman, Marathi) — seeded delayed application + sandbox correction notice for recovery demo
6. **Demo Operator** (`demo-operator`, assisted-service operator) — claims citizen invitation codes (`SAR-...`), assists strictly within active granted scopes
7. **Demo Administrator** (`demo-admin`, platform administrator) — KPIs, scheme publishing/versioning, templates, role matrix, audit log, k-suppressed root-cause analytics
8. **Demo Officer** (`demo-officer`, sandbox government officer) — sandbox queue, document review, approve/reject/correction/escalation transitions (`DEMO-*` apps only)

Demo reset button is available on `/support` (or `POST /api/demo/reset`) and clears only synthetic demo workspace data without deleting real accounts.
