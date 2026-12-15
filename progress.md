# Saarthi: Progress

Frontend-only build for the Root Probe hackathon. Everything runs in the browser against mock services and synthetic demo data. There is no backend, database, real AI or real government integration.

**Status as of 2026-12-15**

| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npx eslint .` | 0 errors (1 intentional warning silenced with a comment) |
| `npx vitest run` | 25 files, 311 tests passing |
| `npx next build` | succeeds, 45 routes |
| Every route over HTTP (dev server) | 200 (and the 404 page works) |
| Real-browser click-through | **not completed** (see "Not verified") |

Run it: `npm install --legacy-peer-deps`, `npm run dev`, open http://localhost:3000. Demo accounts are on `/login` under the **Demo accounts** tab: Ramesh, Savitri and Priya (citizens), Operator, Administrator, Officer.

---

## 1. What has been built

### Foundation
- **Stack:** Next.js 16, React 19, TypeScript, Tailwind v4, Zustand (persisted, synthetic data only), Zod, Vitest, Recharts, lucide-react. Rationale in `docs/tech-stack.md`.
- **Design system:** tokens from the PDF (peach canvas, orange brand, forest-green accents), Inter plus Noto Sans Devanagari, focus rings, skeletons, reduced-motion and print styles, and a UI kit in `components/ui/` (Button, Card, Badge, Banner, Form fields, Tabs, Modal, Toaster, and others).
- **Trilingual UI:** English, Hindi and Marathi with a language switcher. A parity test fails the build if any English key has no Hindi or Marathi version.
- **Display modes:** Easy mode (large text, big tap targets) and Standard mode, plus a text-size control.
- **Layouts:** public header and footer, citizen shell (sidebar, bottom nav on mobile, search, account menu, notification bell, "Talk to Saarthi" button), admin shell and operator shell, plus role-based route guards.
- **Eligibility engine:** deterministic and three-valued (met, unmet, unknown). Blank or skipped answers count as unknown. An income range that straddles a threshold counts as unknown. It uses "may qualify" wording only. 14 tests.
- **Scheme catalogue:** 15 schemes across pension, scholarship, farmer, housing, health, LPG, employment, savings and maternity. All are flagged **unverified** with official-portal source links and no invented specifics.
- **Offline and PWA:** service worker with an allow-list that excludes private routes, a manifest, icons, an offline page and an offline banner.
- **Images:** 16 photos in `public/images/` replaced with sharp, free-licence Unsplash photos at 2x or more of the displayed size. Same filenames and aspect ratios. Credits are in `public/images/CREDITS.md`.

### Public site and sign-in
- `/` landing page: hero, how it works, highlights, population cards, example journey, trust section, FAQ, impact counters and portal links.
- `/how-it-works`, `/impact`, `/support`.
- `/language`, `/signup`, `/verify` (OTP), `/login` (mobile OTP, email and password, demo accounts), `/recover`, `/start`.
- Mock auth with salted hashes. OTP expires after 5 minutes, allows 5 attempts and has resend limits. "Reset demo data" is available.

### Citizen portal
- **Dashboard** (`/dashboard`): greeting banner, next required task, profile completion, may-qualify count, document status, recommended schemes, application tracking, notifications preview, action tiles, family switcher. Easy-mode variant with skeletons and empty states.
- **Onboarding** (`/onboarding`, `/onboarding/results`): adaptive question flow with typed and voice input, skip and "I don't know", and resume after refresh. The results page shows the schemes the person may qualify for, with a reason for each.
- **Profile and family** (`/profile`, `/family`): editable profile, per-field sources, dependants with a subject switcher and confirmation, and data export and delete.
- **Schemes** (`/schemes`, `/schemes/[id]`, `/my-schemes`, `/compare`, `/benefits`, `/roadmap`): search and filters, a per-condition explanation of why someone may or may not qualify, bookmarks, side-by-side comparison, a benefits calculator (confirmed and indicative-unverified totals kept separate) and a roadmap.
- **Documents** (`/documents`, `/documents/upload`, `/documents/[id]`): vault with versions, bulk upload with a sample-document generator, a document-type checklist per scheme, quality and mismatch checks, an AI-extracted review screen (never labelled "verified"), expiry tracking and replacement.
- **Applications** (`/apply`, `/applications`, `/applications/[id]/...`):
  - `/apply?scheme=<id>` pre-selects the scheme.
  - Edit: a form renderer for the pension, scholarship, farmer and generic templates, with AI-assisted prefill and an audit panel.
  - Preview: a read-only summary with per-field sources, a consent flow that is cancelled automatically if data changes, submission modes (Demo sandbox, download or print, self-submit hand-off, operator assist), a **DEMO** receipt, double-click protection, and read-aloud.
  - Tracking: an 11-stage timeline, a simulated status feed, a "what next" card, notices, delay diagnosis, benefit records and withdraw.
  - Correction: officer reason, a corrected version with a diff, re-consent and resubmit.
  - Grievance: an AI-drafted appeal letter that can be edited, copied or printed, with a simulated send.
  - Audit: a per-application audit trail.
- **Notifications** (`/notifications`): grouped by date, filters, mark read, and simulated in-app, SMS, WhatsApp and email preferences with quiet hours.
- **Help tools** (`/help`, `/help/scam`, `/help/notice`, `/help/assistance`): a scam-message checker, a notice interpreter and an assistance-centre locator. Their rules are mock, and outputs are labelled DEMO.
- **Shared access** (`/access`, `/access/shared/[grantId]`): create, revoke and accept grants with scopes, expiry and purpose. A scoped read-only shared view and an activity log. A **Shared access** link was added to the sidebar.
- **"Talk to Saarthi" assistant:** an overlay with text and voice, aware of which page you're on, using an allow-listed toolset and guardrails. It runs on an offline rule-based "Demo AI".

### Admin and operator
- **Admin** (`/admin/...`): dashboard, applications (Demo Officer Workspace), schemes and scheme detail, analytics (funnel, barriers, trends, usage, small-count suppression, CSV export, synthetic-data banner), notification templates editor with preview and a personal-data check, audit log with filters and CSV, roles and permission matrix, and a scheme verification queue.
- **Operator** (`/operator`, `/operator/start`, `/operator/session/[grantId]`): a citizen sees nothing until a grant is active and the operator confirms consent. Assisted drafting reuses the application and document services. Every action is audit-logged, and a hand-off checklist is included.

### Docs
`PRD.md`, `Plan.md`, `README.md`, `.env.example`, `docs/CONTRACT.md`, `docs/tech-stack.md`, and per-area notes in `docs/progress/` (A to H).

---

## 2. Not verified

- **No real-browser run-through.** Pages were checked by compile, build, HTTP 200 and tests only. A headless-browser check (login, every page, console errors, 360px overflow, image loading) was started and stopped before it finished. Nobody has clicked through the sandbox submit, consent, voice flow or the layouts at 360, 768, 1024 and 1440 widths.
- **Hindi and Marathi copy** needs a native-speaker read.
- **Page reload during a sandbox send** leaves an application stuck in "sending" with no action offered.
- **Notification category toggles** are saved on the device but don't change what actually gets delivered.

---

## 3. Yet to be built or fixed

**Frontend**
1. Full manual and automated browser pass: every button, tab, modal and form, console errors, and responsive checks at 360, 768, 1024 and 1440 widths. Fix whatever it finds.
2. Compare and roadmap are behind login, so logged-out visitors who pick schemes in the public catalogue are sent to the login page. Move them to the public side or add a clear prompt.
3. Public population cards on the landing page all link to `/schemes` with no category filter.
4. Easy/Standard mode usage isn't in the analytics data, so the admin chart covers language only.
5. The analytics report takes about 9 seconds to build in a test. Profile it so the filters don't feel slow.
6. The officer banner photo is a generic desk professional. Swap it for a licensed government-office photo.
7. Photos are free Unsplash images, not custom art. Replace with commissioned photography before any public launch.
8. Tidy up: remove the unused `av-q1` to `av-q5` images or use them.

**Content and data**
9. **Verify all 15 schemes** against official guidelines: criteria, amounts, documents. Every scheme is currently marked unverified.
10. Add benefit amounts (`benefit.certain`) once verified, so the benefits totals mean something.
11. Native-speaker review of Hindi and Marathi.

**Backend and integrations (deliberately not started)**
12. Real authentication (httpOnly cookie sessions, hashed passwords server-side), replacing the browser demo auth.
13. Database (for example Supabase with Postgres and row-level security) and file storage, replacing the browser stores.
14. Server routes for the AI assistant, form-fill and notice reading with a real LLM, with secrets kept on the server.
15. Real government and DigiLocker adapters, real SMS, WhatsApp and email delivery, and real submission to portals.
16. Server-side enforcement of consent, access scopes and rate limits.
17. Production setup: deployment, monitoring, a privacy policy and security review.

The mapping from each mock service to its real replacement is in `Plan.md`.
