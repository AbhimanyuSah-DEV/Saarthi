# Saarthi build contract (read this first)

Goal: implement **everything in the product PDF** (`PRD.md` is the condensed spec; PDF page renders are in `_pdf/page*.png`,
reference UIs in `_pdf/p6_img0.png` (A: landing/onboarding), `_pdf/p7_img0.png` (B: citizen dashboard), `_pdf/p8_img0.png` (C: admin)).
Open those images and match the look: warm off-white canvas, peach surfaces, orange primary, forest-green headings, 12–20px radii.

Next.js **16.5 / React 19** (not the version you know: read `node_modules/next/dist/docs/` before using unfamiliar APIs).
Conventions: pages that use state are **client components** (`"use client"`); dynamic routes use `useParams()` (client) —
avoid async `params` props, middleware/proxy, server actions, and `next/image` remote config (use `<img>`, local `/images/*`).
`cacheComponents` is OFF. No `any`. No `console.log`. No secrets in code. No `Math.random()` for ids (use `uid()`).

## Hard product rules (PRD §1.4, §6) — violating any is a bug
- Wording: "may qualify / appears to match / more information needed". Never "eligible/approved/guaranteed".
- AI document reading is **never** "verified": use `t("demo.aiNotOfficial")`.
- Sandbox/demo artefacts always show `DEMO` (`<DemoTag/>`, ids from `demoRef()`); handoff is **never** called "submitted".
- AI is the mock "Demo AI (offline)": scripted, schema-validated (Zod), allow-listed tools, refuses to invent criteria/status. Label it.
- Blank/skipped ≠ "No". Use `ProfileAnswer.status`. Sensitive fields (category, disability, orphan) optional + purpose text.
- Mask Aadhaar/bank numbers (`maskId`). No PII in notifications text or analytics events.
- Every status = text + icon (never colour alone). Visible focus. ≥48px targets in Easy mode (`min-h-[var(--tap)]`).
- Voice always has a text/tap alternative; nothing auto-plays; user starts/stops the mic; no audio retained.
- Loading = skeleton; empty = ONE next action; errors state the fix and keep data; handle offline.
- Responsive at 360 / 768 / 1024 / 1440, no horizontal overflow. Support Easy + Standard mode (`useSession().uiMode`).

## i18n
`const { t, tx, locale } = useT()` (`@/lib/i18n/useT`). `t("ns.key", {var})` for UI strings, `tx(localText)` for data `LocalText`.
**Only edit your own namespace file** `lib/i18n/messages/<ns>.ts` (flat keys, `ns.` prefix, fill en + hi + mr; Marathi/Hindi must be natural,
not transliterated English). Shared strings live in `common.ts` (`act.*`, `nav.*`, `status.*`, `match.*`, `cat.*`, `demo.*` …): reuse them, don't redefine.
Format with `formatDate / formatINR / formatNumber` from `@/lib/utils`.

## Foundation you can import (already built, do NOT rewrite; additive changes only, and report them)
- Types: `@/lib/types` (all domain types). Routes: `@/lib/routes` (`ROUTES`, `safeNext`). Utils: `@/lib/utils` (`cn uid demoRef hashObject lt formatDate formatINR maskId sleep …`).
- Profile fields/completion/age: `@/lib/profile-fields` (`FIELDS, INCOME_RANGES, profileCompletion, ageOf, mkAnswer, fieldLabel, relevantFieldKeys`).
- Eligibility (pure, tested): `@/lib/eligibility/engine` (`evaluateScheme, evaluateAll, isRecommendable, summarise`); docs: `@/lib/eligibility/documents` (`buildChecklist, checklistProgress`).
- Data: `@/data/schemes.seed` (`SCHEMES, getScheme, SCHEME_CATEGORIES`, 15 schemes, all flagged unverified), `@/data/documents.catalog` (`DOC_CATALOG, COMMON_DOC_TYPES`).
- Voice: `@/lib/voice/speech` (`createRecognizer, speak, cancelSpeech, isRecognitionSupported, SPEECH_LANG`).
- Stores (zustand, persisted synthetic demo data, rehydrate after mount — gate on `useHydrated()` if you read persisted state outside the guarded shells):
  `useSession` (user, locale, uiMode, textSize, onboardingMode, proactiveHelp) · `useProfile` / `useActiveProfile()` / `useActiveAnswers()` (subjects incl. family) ·
  `useDocuments` (vault) · `useApplications` (full lifecycle API incl. optimistic `saveDraft`, consent invalidation, correction versions, `currentAppVersion`) ·
  `useNotifications` (`push()` dedupes + honours prefs; call it on every trigger) · `useAnalytics` (`trackBarrier`, `logAudit` helpers) · `useAssistant`/`toast` (`@/store/ui`).
- UI kit `@/components/ui`: `Button` (also `href`), `Card`, `SectionTitle`, `Badge`, `DemoTag`, `Banner`, `ProgressBar`, `Skeleton`, `PageSkeleton`, `EmptyState`, `Spinner`,
  `Field`+`Input/Select/Textarea/Checkbox/RadioCards`, `Tabs`, `Modal`, `toast()`. Layout `@/components/layout`: `Logo`, `LanguageSwitcher`, `ModeToggle`, `TextSizeControl`, `TalkButton`,
  `Avatar`, `PublicShell`, `CitizenShell`, `SidebarNav`/`BottomNav` (reusable for admin/operator), `AuthGuard`, `AccessDenied`, `NotificationBell`, `AccountMenu`.
- Tailwind tokens (see `app/globals.css`): `bg-canvas bg-peach bg-brand text-brand-strong text-forest bg-pale text-ink text-muted border-line text-danger bg-warn-soft bg-info-soft`,
  `rounded-card rounded-panel shadow-card shadow-pop`. Orange TEXT on peach must use `text-brand-strong`.
- Photos in `public/images/`: `hero-family.jpg`, `farmer-turban.jpg` (portrait), `banner-ramesh.jpg` (wide banner), `banner-officer.jpg`, `av-oldwoman/av-student/av-farmer/av-q1..q5.jpg` (small avatars), `sc-pension/sc-house/sc-health/sc-lpg.jpg` (scheme thumbs; low-res, use `object-cover`, keep displayed size modest). Photography only where the references use it (don't plaster every screen).
- Layout groups already exist: `app/(public)/layout.tsx` (PublicShell), `app/(auth)/layout.tsx` (minimal), `app/(citizen)/layout.tsx` (AuthGuard citizen + CitizenShell). Admin/operator layouts are created by their owner.

## Service layer rule
UI never reads storage/AI directly for *behaviour*: put logic in `services/<area>.ts` (async, returns promises, simulates latency with `sleep`) over the stores, so Supabase/Gemini can replace it later. Components call services + stores.

## Ownership — edit ONLY your files. Others' files: read-only. Need a change in shared code? Make the smallest additive edit and mention it in your report.
| Area | Routes (under `app/`) | Also owns |
|---|---|---|
| **A public+auth** | `(public)/page.tsx, how-it-works, impact, support`; `(auth)/language, signup, login, verify, start`; `(citizen)/help/page.tsx` (Help & Support hub) | `components/landing/*`, `services/auth.ts`, `data/demo-users.ts`, `lib/demo.ts` (reset demo), `messages/landing.ts, auth.ts` |
| **B onboarding+profile+family** | `(citizen)/onboarding, onboarding/results, profile, family` | `data/questions.ts`, `components/onboarding/*`, `components/voice/*` (MicButton, TranscriptEditor, useVoiceInput), `services/profile.ts`, `messages/onboarding.ts` |
| **C schemes** | `(public)/schemes, schemes/[id]`; `(citizen)/my-schemes, compare, benefits, roadmap` | `components/schemes/*`, `services/schemes.ts`, `lib/benefits.ts`, `lib/roadmap.ts`, `messages/schemes.ts` |
| **D documents** | `(citizen)/documents, documents/upload, documents/[id]` | `components/documents/*`, `services/documents.ts` (mock pipeline + synthetic extractor, deliberate name-mismatch fixture), `messages/documents.ts` |
| **E applications+tracking** | `(citizen)/apply, applications, applications/[id], …/edit, …/audit, …/preview, …/correction, …/grievance` | `data/form-schemas.ts` (templates `pension, scholarship, farmer, generic`), `components/applications/*`, `components/tracking/*`, `services/applications.ts, submission.ts, audit.ts, tracking.ts`, `services/ai/form-assistant.ts`, `messages/applications.ts` |
| **F dashboard+notifications+AI** | `(citizen)/dashboard, notifications` | `components/ai/*` (**replace** `AssistantHost.tsx` stub), `services/ai/assistant.ts`, `services/notifications.ts`, `components/dashboard/*`, `lib/ai/*`, `messages/dashboard.ts, assistant.ts` |
| **G admin+operator+access** | `admin/**`, `operator/**` (own route groups + layouts + shells), `(citizen)/access` | `store/access.ts`, `lib/access.ts` (`hasScope`), `components/admin/*, operator/*`, `services/analytics.ts, access.ts`, `data/synthetic-analytics.ts`, `messages/admin.ts, access.ts` |
| **H help tools** | `(citizen)/help/scam, help/notice, help/assistance` | `components/help/*`, `services/help.ts`, `data/assistance-centres.ts`, `messages/help.ts` |

## Cross-area contracts
- **Triggers → notifications**: whoever causes an event calls `useNotifications.getState().push({userId, eventKey, kind, title, body, href})` (eventKey stable → dedupes). E: receipt/status/correction/decision/delay; D: document expiring/mismatch; C/B: new matching scheme (A scheme matching result changes); F owns `services/notifications.ts` helpers (`notifyX`) — E/D may call `push` directly.
- **Barrier events**: call `trackBarrier({stage, reason, schemeId?, detail: <taxonomy code>, language})` on onboarding abandon/skip, unknown criterion shown, document missing/invalid, validation failure, assistance requested, correction reason. Never PII.
- **Audit**: `logAudit({actorId, action, resourceId})` for consent, submission, document download/delete, grant changes, status changes.
- **Application ⇄ documents**: `ApplicationVersion.docRefs[requirementId] = documentVersionId` (exact version). E reads `useDocuments`; D never writes applications.
- **Eligibility**: always `evaluateScheme(scheme, answers)` — never re-implement rules; show `EligibilityResult.evidence` (observed value, rule text, `sourceUrl`, `checkedAt`).
- **Assistant context**: F exposes `useAssistantContext()` building `AiContext` (route, scheme, safe profile summary, errors, doc meta, app status). Other pages may register page-level suggested questions by calling `registerPageHelp({ routePrefix, suggestions: LocalText[] })` from `lib/ai/page-help.ts` (F creates it; until then a page simply doesn't register). Pages that detect repeated failures call `reportStuck(stepKey)` from `lib/ai/stuck.ts` (both files ALREADY EXIST as working foundation implementations — F wires the host to them, others just import).
- Voice input hook for forms: `components/voice/useVoiceInput.ts` ALREADY EXISTS (`{supported, listening, transcript, setTranscript, confidence, error, start, stop, reset}`); B adds MicButton/TranscriptEditor next to it.

## Working rules for parallel agents
1. **Do NOT run `next build` / `next dev` / `npm install`** (shared folder → lock + dependency clashes). Verify with `npx tsc --noEmit` (ignore errors in files you do not own; they are other agents mid-work) and `npx eslint <your files>`. If you truly need a dependency, say so in your report instead of installing.
2. Vitest for pure logic you add (`npx vitest run <file>` is safe).
3. Finish completely: every screen has loading/empty/error/offline-safe states, 3 languages, a11y labels, responsive layout, Easy-mode friendly. A static mock is NOT done.
4. Final report (≤ 25 lines): routes created, public exports other areas may use, shared-file edits you made, anything unfinished/blocked.
