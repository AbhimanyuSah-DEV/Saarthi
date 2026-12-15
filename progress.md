# Saarthi: Implementation Progress

**Status as of 2026-12-15 (Full-Stack Implementation & Verification Complete for Prototype)**

| Check | Result |
|---|---|
| `npm run typecheck` (`tsc --noEmit`) | Passed (0 errors) |
| `npm run lint` (`eslint`) | Passed (0 errors, 0 warnings) |
| `npm test` (`vitest run`) | 27 files, 329 tests passed (includes integration, security & live Gemini smoke test) |
| `npm run build` (`next build`) | Passed (81 static/dynamic page & API entries compiled cleanly) |
| `npm run seed:demo` | Seeded 76 schemes, 8 demo users, 5 citizen/dependent profiles, 3 docs, 2 apps, 2 sandbox records |
| Live Browser Verification (`http://localhost:3010`) | Passed across `/api/health`, `/` (desktop 1280px & mobile 360px), `/schemes`, `/login`, `/dashboard`, Saarthi AI Companion (live Gemini reply), `/documents`, `/notifications`, `/admin`, `/admin/analytics`, and `/operator` with 0 console errors & 0 HTTP 4xx/5xx API errors |

---

## Completed Stages

- **Stage 1 — Codebase Audit:** Audited all public, auth, citizen, family, operator, officer, and admin routes, Zustand stores, services, and i18n dictionaries.
- **Stage 2 — Database & Security Foundation:**
  - Created normalized PostgreSQL schema (`supabase/migrations/202612150001_saarthi_schema.sql` — 78 tables), RLS policies + private `saarthi-documents` bucket + transactional RPC (`202612150002_rls_and_storage.sql`), and seed SQL (`supabase/seed/seed.sql`).
  - Built persistent Node SQLite local development adapter (`server/db/local-sqlite.ts`, 26 tables), private storage handler with HMAC-signed time-limited download tokens (`server/storage/private-files.ts`), httpOnly HMAC-signed `saarthi_session` auth + Supabase Auth support (`server/auth/session.ts`), and scrypt password hashing (`server/db/seed-runtime.ts`).
- **Stage 3 — Government Sandbox & Scheme Catalogue:**
  - Implemented `GovernmentServiceProvider` (`server/gov/provider.ts`) and DB-backed `SandboxGovernmentProvider` (`server/gov/sandbox-provider.ts`) under `GOV_ADAPTER_MODE=sandbox`.
  - Expanded synthetic catalogue (`data/schemes.seed.ts` + `data/schemes.extended.ts`) to **76 diverse schemes** covering agriculture, education/scholarships, healthcare, women/child, seniors, disability, employment/skills, housing, financial inclusion, rural development, Maharashtra state & nationwide schemes, with boundary/expired/mutually-exclusive rules.
- **Stage 4–7 — Onboarding, Documents, Applications, Tracking, Corrections & Grievances:**
  - Connected `services/*` and `store/*` (`services/sync.ts`, `profile.ts`, `documents.ts`, `applications.ts`, `submission.ts`, `tracking.ts`, `grievance.ts`, `notifications.ts`, `access.ts`, `officer.ts`, `help.ts`, `analytics.ts`, `scheme-admin.ts`, `admin-config.ts`) to 49 App Router API routes (`app/api/**`).
  - Implemented multi-file private uploads with magic-byte checks, duplicate SHA-256 detection, versioning, optimistic draft concurrency (`draftRevision`), automatic consent invalidation on draft changes, idempotent `DEMO-` sandbox submissions, status state machine, evidence-based delay diagnosis, linked correction revisions, notices & grievance drafting.
- **Stage 8 — Gemini AI & Two-Way Voice:**
  - Implemented server-side Gemini client (`server/ai/gemini-client.ts`) and orchestrator (`server/ai/orchestrator.ts`) wired to `POST /api/ai/chat`, `POST /api/ai/form`, multimodal document extraction in `POST /api/documents/upload`, notice/scam helpers, and admin insights, with strict guardrails and honest fallback.
- **Stage 9–11 — Cross-Portal Access, Root-Cause Analytics & Demo Workspace:**
  - Enforced server-side RBAC, consent-scoped family & operator invitations (`SAR-*` codes, scope gating, instant revocation), sandbox officer actions, admin scheme versioning/templates/roles/audit log, k-suppressed Root Probe barrier analytics (`services/analytics.ts`, `app/api/analytics/**`), 8 demo personas, and isolated demo reset (`POST /api/demo/reset`, `npm run seed:reset`).

---

## Remaining Limitations & Pending External Configuration

- **Supabase Postgres DDL & Service Role Key:** `SUPABASE_SERVICE_ROLE_KEY` and Supabase CLI/psql DB connection are not configured in `.env`; therefore the SQLite local persistence + local private storage adapter currently serves server persistence while SQL migrations await execution on the target Supabase project.
- **External Messaging Providers:** `SMS_API_KEY`, `WHATSAPP_ACCESS_TOKEN`, `RESEND_API_KEY`, and `FCM_SERVER_CREDENTIALS` are unconfigured; non-in-app notifications remain clearly labelled as simulated/disabled (demo OTP `123456`).
- **Minor Non-Blocking UI Polish Observations:** Tablet-width (`~761px`) badge spacing on `/dashboard`, tiny scrollbar thumb in horizontal tablists, slight top-edge overlap with sticky header at `1280px` on scrolled `/admin` views, donut legend showing counts/percentages without text labels, and AI companion modal badge still displaying offline label even when backend is in live Gemini mode.
