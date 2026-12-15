# Saarthi — Build Plan (Frontend First, 1-Day Hackathon)

> Companion to [PRD.md](PRD.md). Built from `Saarthi_Complete_Product_and_Development_Blueprint.pdf`.
> **Constraint:** one day (15 Dec 2026). Frontend only, mock-backed. Citizen journey first; admin is a stretch.
> **Rule of thumb:** a working vertical slice beats broad half-built screens. Every phase ends with something demoable.

---

## 0. Guiding Decisions

| Decision | Choice |
|---|---|
| Framework | Next.js (App Router) + TypeScript + Tailwind |
| Data | Mock adapters behind a typed `services/` layer (swap for Supabase/Gemini later) |
| AI | Scripted mock adapter, labelled **"Demo AI (offline)"** |
| Voice | Browser Web Speech API (`en-IN`, `hi-IN`, `mr-IN`) with text fallback |
| i18n | Small typed dictionary, en / hi / mr |
| Persistence (demo) | Zustand `persist` for **synthetic data only** (drafts survive refresh) |
| Eligibility | Pure TS module + unit tests (Vitest) |
| Charts | Lightweight (Recharts) for the stretch admin view |
| Scope order | Citizen P0 → polish → stretch admin |

**Non-negotiables while building** (from PRD §1.4, §6):
- Never claim government affiliation; no emblem; footer disclaimer.
- Wording is "may qualify / appears to match", never "eligible/approved".
- AI analysis is never called "verified".
- Sandbox outputs always show `DEMO`.
- No secrets in code; `.env.example` placeholders only; `.env*` in `.gitignore`.
- Zod-validate every form and mock "API" payload.
- Seed scheme data carries source/date/last-checked and an **unverified** flag. Do not invent criteria, amounts or URLs.

---

## 1. Timeline at a Glance

Times are relative, so shift them to your actual start. Roughly 10–11 working hours plus buffer.

| Block | Phase | Output | Est. |
|---|---|---|---|
| 1 | Setup & design system | Repo, tokens, layout shells, i18n skeleton | 1.0 h |
| 2 | Landing + language + auth | Public site, language picker, mock signup/login | 1.5 h |
| 3 | Eligibility engine + schemes | Tested engine, seed data, catalogue + detail | 2.0 h |
| 4 | Onboarding wizard + voice | Adaptive profile, voice mode, provisional matches | 1.5 h |
| 5 | Documents | Bulk upload, simulated extraction, review, vault | 1.5 h |
| 6 | Dashboard | Easy/Standard modes, next-action, tracking widgets | 1.0 h |
| 7 | Applications | Form schema, AI + manual, audit, preview, consent, sandbox submit | 2.0 h |
| 8 | Tracking + notifications + AI overlay | Timeline, correction flow, notification centre, Talk to Saarthi | 1.5 h |
| 9 | Polish, a11y, responsive, demo prep | Checklist pass, seed/reset, README | 1.0 h |
| S | **Stretch** | Admin dashboard, delay diagnosis, benefits calc | as time allows |

**Cut order if behind** (drop from the bottom): Stretch → notification channels beyond in-app → scheme compare → Standard-mode sidebar polish → Hindi/Marathi coverage beyond core flow strings. **Never cut:** eligibility engine tests, the document mismatch demo, consent invalidation, the `DEMO` receipt.

---

## 2. Project Structure

```
saarthi/
├─ app/
│  ├─ (public)/            # landing, schemes, how-it-works, impact, support
│  ├─ (auth)/              # language, signup, login, verify-otp
│  ├─ (citizen)/           # dashboard, onboarding, schemes, documents,
│  │                       # applications, notifications, profile, help
│  ├─ (admin)/             # stretch: admin dashboard
│  ├─ layout.tsx
│  └─ globals.css
├─ components/
│  ├─ ui/                  # Button, Card, Input, Chip, Progress, Tabs, Modal, Skeleton, Banner…
│  ├─ layout/              # Header, Sidebar, BottomNav, Footer, PageShell
│  ├─ voice/               # MicButton, VoiceOverlay, TranscriptEditor
│  ├─ schemes/             # SchemeCard, EligibilityList, EvidenceRow
│  ├─ documents/           # DropZone, Checklist, FileRow, ReviewForm, VaultCard
│  ├─ applications/        # FormRenderer, AuditPanel, PreviewDoc, ConsentBox
│  └─ tracking/            # Timeline, StatusBadge, SourceTag
├─ lib/
│  ├─ eligibility/         # engine.ts, types.ts, engine.test.ts   (PURE, no I/O)
│  ├─ i18n/                # dictionary.ts (en/hi/mr), useT.ts, format.ts
│  ├─ voice/               # speech.ts (STT/TTS wrappers, feature detection)
│  ├─ validation/          # zod schemas
│  └─ config.ts            # feature flags, demo-mode flags
├─ services/               # interfaces + mock implementations
│  ├─ schemes.ts  profile.ts  documents.ts  applications.ts
│  ├─ ai.ts       notifications.ts  analytics.ts  auth.ts
│  └─ mock/               # fixtures + mock adapters
├─ data/
│  ├─ schemes.seed.ts      # seeded scheme versions (flagged unverified)
│  ├─ form-schemas.ts      # 3 application templates
│  ├─ questions.ts         # adaptive profile question graph
│  └─ demo-users.ts        # synthetic personas only
├─ store/                  # Zustand stores (session, profile, drafts, notifications)
├─ public/images/          # hero & dashboard photography (licensed)
├─ .env.example            # placeholders only
├─ .gitignore              # includes .env*
├─ README.md
└─ PRD.md / Plan.md
```

---

## 3. Phase Details

### Phase 1 — Setup & Design System (≈1 h)

**Tasks**
- [ ] `npx create-next-app@latest saarthi` (TS, Tailwind, App Router, ESLint). Add `zod`, `zustand`, `@tanstack/react-query`, `lucide-react`, `vitest`, `@testing-library/react`, `recharts` (stretch), `clsx`.
- [ ] Tailwind theme from tokens: `canvas #FFFCF8`, `peach #FFF0E4`, `brand #C94A08`, `forest #165B38`, `pale #EAF4E8`, `ink #18251F`, `muted #59665F`, `line #E7E5E0`, `danger #A82D24`. Radius 12–20 px, spacing on 8 px grid.
- [ ] Fonts via `next/font`: Inter + Noto Sans Devanagari.
- [ ] Base UI kit: Button (primary/secondary/ghost, ≥48 px target in Easy Mode), Card, Input/Select/Radio-card, Progress, Tabs, StatusBadge (**icon + text**), Banner (offline/demo), Skeleton, Modal, Toast.
- [ ] Global `focus-visible` ring; `prefers-reduced-motion` respected.
- [ ] **Easy/Standard mode** via a `data-mode` attribute on `<html>` driving font size, spacing and target size tokens. Text-size adjuster (A− / A / A+).
- [ ] Layout shells: public Header+Footer, citizen **Sidebar (220–250 px)** + Topbar (search, Talk to Saarthi, bell, avatar), mobile **BottomNav** (Home, Schemes, Applications, Help + mic).
- [ ] i18n: `dictionary.ts` with `en | hi | mr`, `useT()` hook, locale stored in the store, `Intl` date/number formatting with `en-IN | hi-IN | mr-IN`.
- [ ] `.gitignore` (incl. `.env*`), `.env.example` (placeholders only, names from PDF §20B), `lib/config.ts` feature flags (`AI_MODE=mock`, `GOV_ADAPTER_MODE=sandbox`).
- [ ] Persistent **DemoBanner** ("Demo data, not an official government service").

**Done when:** the app boots, the shells render at 360/768/1440 with no overflow, and the language switch changes nav strings.

---

### Phase 2 — Landing, Language & Auth (≈1.5 h)

**Screens** (Reference A)
- [ ] **Landing:** hero (photo + peach gradient, "Saarthi", Hindi tagline *हर कदम आपके साथ*, **Get Started** + **Talk to Saarthi**), feature strip (Voice-first, Multilingual, Personalised, Secure), 3-step explainer, population categories, example journey, accessibility/privacy, FAQ, final CTA, footer with sources + **independent-platform disclaimer**.
- [ ] **Language picker** page (English / हिन्दी / मराठी cards, selected = orange ring + check). Reachable before signup and from the header.
- [ ] **Signup:** name, mobile (+91), Send OTP, "Continue with Google" (disabled/"not configured" state), already-have-account link.
- [ ] **OTP verify:** 6-digit input, resend timer, **attempt cap + expiry shown**, rate-limit error state.
- [ ] **Login** + demo account chooser ("Use demo citizen: Ramesh / Savitri").
- [ ] Mode chooser after signup: **Manual** or **Voice** onboarding.
- [ ] Route guard (middleware or layout check) → unauthenticated deep link redirects to login, then returns to the original path. Unauthorised → safe access-error page.

**Mock auth:** `services/auth.ts` accepts fixed demo OTP, enforces attempt cap and expiry in the mock, and returns a session stored in the Zustand store. **No real token in `localStorage`;** the demo session object holds synthetic data only. Real backend uses httpOnly cookies.

**Done when:** language → signup → OTP → mode choice works, refresh keeps the session, and a protected deep link round-trips through login.

---

### Phase 3 — Eligibility Engine & Scheme Catalogue (≈2 h) ⭐ core

**3a. Engine (`lib/eligibility/`) — write tests first**
```ts
type Op = 'eq' | 'in' | 'gte' | 'lte' | 'between' | 'present' | 'ageBetween' | 'residesIn';
type Condition = { id: string; field: string; op: Op; value: unknown;
                   mandatory: boolean; ruleText: string; sourceRef: string };
type Group = { type: 'AND' | 'OR'; items: (Condition | Group)[] };
type Result = 'MET' | 'UNMET' | 'UNKNOWN';
type ConditionResult = { conditionId: string; result: Result;
                         observed: unknown; ruleText: string; sourceRef: string };
type Overall = 'DOES_NOT_MATCH' | 'APPEARS_TO_MATCH' | 'NEEDS_INFO';
```
- [ ] Profile values are `{ value, status: 'known' | 'unknown' | 'skipped' }`; **missing/skipped ⇒ `UNKNOWN`, never `UNMET`.**
- [ ] AND/OR group evaluation (three-valued logic): AND: any UNMET → UNMET, else any UNKNOWN → UNKNOWN. OR: any MET → MET, else any UNKNOWN → UNKNOWN.
- [ ] Overall: any **mandatory** UNMET → `DOES_NOT_MATCH`; all mandatory MET → `APPEARS_TO_MATCH`; else `NEEDS_INFO`.
- [ ] If a value is a range straddling a threshold → `UNKNOWN` (exact value needed).
- [ ] Output is an **evidence array**, not a boolean. Document readiness is a separate function (`evaluateDocuments`).
- [ ] **Vitest cases:** exact boundary (age 59/60, income at limit ±1), AND/OR mixes, unknown propagation, jurisdiction mismatch, skipped sensitive field doesn't flip result, range-straddle.

**3b. Seed data (`data/schemes.seed.ts`)** — ~6–8 schemes for today (target 15–20 later)
- [ ] Spread across categories: pension, education, farming, healthcare, housing, disability, women/child, employment (central + Maharashtra).
- [ ] Each record has the full PDF §9 field set: `sourceUrl`, `sourceDate`, `lastChecked`, `version`, `status: 'draft-unverified'`, translations, doc requirements with alternatives.
- [ ] **Source accuracy:** pull criteria from the official guideline for each scheme (myscheme.gov.in / ministry portals) and record the date. Where I haven't verified something, mark `verified: false` and show the "Demo data — verify against official guideline" flag in the UI. Don't guess amounts, ages or income caps.
- [ ] 3 schemes get full **form schemas** (`data/form-schemas.ts`): one pension, one education, one farming/health. Demo path uses the pension scheme.

**3c. UI**
- [ ] **Schemes list:** search box + filters (category, jurisdiction, match status), `SchemeCard` (category chip, benefit, "may qualify / needs info / does not currently match" badge with icon + text, source date).
- [ ] **Scheme detail** tabs: Overview · Eligibility (per-condition ✔ / ✖ / ? rows with observed value, rule text, source link + date) · Documents (required/optional/conditional + alternatives) · How to Apply (official link, disclaimer).
- [ ] "Why this was recommended" panel; bookmark toggle; unverified/expired flag.
- [ ] Anonymous users see the public catalogue with no personal match status.

**Done when:** `vitest` passes, and the detail page shows MET/UNMET/UNKNOWN with dated evidence for a demo profile.

---

### Phase 4 — Onboarding Wizard + Voice (≈1.5 h)

- [ ] **Question graph** (`data/questions.ts`): each node = `{ id, field, type, options, showIf, sensitive?, purposeText }`. Branches: student → course/institution; farmer → land status; age ≥ 60 → pension/retirement; unemployed → work history (only if needed).
- [ ] **Wizard UI** (Reference A, "Let's get to know you"): left step list (Personal, Family, Income & Occupation, Life Situation, Documents, Review), **one question per screen**, Back / Next / **Skip**, progress bar, `Type | Speak` toggle.
- [ ] Skip stores `skipped` (never "No"). Sensitive fields show a purpose line and an explicit "Prefer not to say".
- [ ] Exact DOB and income inputs; distinguish individual vs household income; range fallback marks the criterion uncertain.
- [ ] **Autosave** on every answer; resume at the last question after refresh.
- [ ] Provenance recorded per field (`self-reported`).
- [ ] **Voice mode:** `lib/voice/speech.ts` wraps `SpeechRecognition` / `speechSynthesis` with feature detection. Flow: speak question (user-initiated) → listen → **editable transcript** → mock "NLU" maps to structured value → **repeat key details for confirmation** → next. States: listening / speaking / paused; mic denied / unsupported → inline fallback to manual with message. No auto-play; no audio retained.
- [ ] Switch Manual ↔ Voice mid-flow without losing answers.
- [ ] **Profile summary** (editable, consent note, completion % from *relevant* fields only), "Continue with incomplete profile" allowed → results marked provisional.
- [ ] **"Verifying your details…" → "We found N schemes"** screen (Reference A) driven by the real engine output, using "may qualify" wording.
- [ ] Changing language mid-flow keeps data.

**Done when:** voice (Chrome) and manual both produce the same stored profile; skipped income gives UNKNOWN criteria, not a false rejection.

---

### Phase 5 — Documents: Bulk Upload & Vault (≈1.5 h)

- [ ] **Consolidated checklist:** union + dedupe of `evaluateDocuments` across matched schemes; each row labelled required/optional/conditional with reason + source; "one document satisfies N schemes" indicator.
- [ ] **DropZone:** multi-file picker + drag-drop + camera capture (`capture` attribute); PDF/JPG/PNG; 10 MB cap; client-side MIME + extension + magic-byte check; rejected files listed with a reason.
- [ ] **Simulated pipeline** (`services/mock/documents`): `quarantine → validate → classify → extract → quality → compare` with per-file progress and **retry on a forced partial failure** (one file fails once, then succeeds). Pipeline stages are displayed as text.
- [ ] Synthetic extraction fixtures. **One fixture has a deliberate name mismatch** (profile "Ramesh Patil" vs doc "Ramesh Patel") plus one low-confidence field, to drive the demo. Duplicate detection via a content hash.
- [ ] **Editable review screen:** extracted fields with confidence, mismatch highlighted with an AI explanation ("Demo AI"), fix or confirm each. **ID and bank numbers are masked** (`XXXX XXXX 1234`). Label: "Read by Saarthi — **not** official verification."
- [ ] **Vault:** cards/list (type, upload date, validity if explicit, status badge: uploaded / reviewed / needs attention / expired / missing), view / download / delete / replace, version history, and a requirement→document map.
- [ ] **Missing documents:** alternatives, official acquisition steps, link, add to action checklist; **Skip for now** always available.

**Done when:** 4–5 files upload in one action, one fails and retries, the mismatch is flagged and fixable, and the vault shows the result.

---

### Phase 6 — Citizen Dashboard (≈1 h)

Reference B, with the PDF's corrections.
- [ ] Welcome banner ("Namaste, Ramesh ji") with **photo only here**, not repeated everywhere.
- [ ] Cards: Profile completion (computed), Documents (computed "N of M uploaded"), **Potentially matching schemes N** (engine count; **no mock ₹ totals**).
- [ ] Recommended schemes (3 cards, "Start application"), Application tracking list, bottom action tiles (Talk to Saarthi, Upload documents, Document vault, Track applications).
- [ ] **Next required task** callout: derived from state (incomplete profile → missing docs → continue draft → respond to correction).
- [ ] **Easy Mode:** one big next-action card + 3 large tiles, minimal nav. **Standard Mode:** sidebar + compact metrics. Same data, toggle persisted.
- [ ] Empty states give exactly one next action. Loading skeletons.

**Done when:** every number on the dashboard comes from state, and the mode toggle swaps layouts without data change.

---

### Phase 7 — Applications (≈2 h) ⭐ core

- [ ] **Form schema** + `FormRenderer`: field types (text, date, select, radio, number, file-ref, checkbox), required flag, Zod validation, `showIf`, source mapping (`profile.fullName` → field), doc requirement refs. **Manual and AI modes render from the same schema.**
- [ ] **Prefill** from confirmed profile + extracted doc fields; prefilled values show their provenance chip.
- [ ] **Autosave** + resume + progress; optimistic `version` counter on the draft.
- [ ] **AI mode:** chat-style panel beside the form. Mock AI asks only for *missing* required fields (text or voice), returns a **structured patch**; the patch is **Zod-validated before it's applied**, and the user sees and confirms what changed. AI never changes eligibility facts.
- [ ] **Pre-submission audit:** deterministic checks (required, format, rule, doc, duplicate). Split into **Blocking** vs **Warnings**, each with evidence and a next step. Readiness = completed applicable checks ÷ applicable checks, shown as "X of Y checks complete", not as an approval likelihood.
- [ ] **Final preview:** full rendered application (all fields, attachments, scheme, recipient authority, source, route). Edit / **read aloud (sensitive masked by default)** / download PDF (print stylesheet or `jsPDF`) / approve.
- [ ] **Consent:** checkbox + typed purpose; stores `{ purpose, snapshotHash, version, timestamp, actor }`. **Any edit after consent invalidates it** (hash compare) and returns to preview.
- [ ] **Submission mode selector** driven by scheme capability flag: `live` (disabled, "not configured"), `handoff` (export + open official link; shown as **"Prepared, not submitted"**), `sandbox` (simulated; **DEMO banner + `DEMO-` ID** on screen and in the export).
- [ ] **Idempotency:** a submit click disables the button, generates an idempotency key, and de-dupes in the mock service, so double-click can't create two records. Simulated timeout → "We're not sure it went through" state with a reconcile button. **No fake success.**
- [ ] Duplicate-application guard (existing pending submission for the same scheme + subject).
- [ ] Immutable **receipt** page.

**Done when:** pension flow end-to-end (prefill → AI fills gaps → audit → preview → consent → sandbox receipt); editing after consent forces re-consent; double-click yields one record.

---

### Phase 8 — Tracking, Notifications & Talk to Saarthi (≈1.5 h)

**Tracking**
- [ ] **Timeline** across the lifecycle statuses (PRD §4.7) with application ID, scheme, **source tag (official / citizen / demo)**, last-updated, next action, published expected timeline (if any), receipt. Show "Status unknown" and stale-timestamp warnings. Original raw status text preserved next to the normalised one.
- [ ] **Demo status simulator** (clearly labelled) advances the sandbox application → **Correction requested** with a synthetic notice.
- [ ] **Correction flow:** notice view (original evidence) → plain-language explanation (mock AI) → pinpoint the incorrect/missing field → create a **new linked version** (original stays immutable) → re-audit → re-consent → resubmit.
- [ ] Record citizen-reported updates and benefit receipt (labelled citizen-reported).
- [ ] *(Stretch)* Delay diagnosis: Confirmed / Plausible / Unknown buckets, corrective checklist, draft grievance. No approval prediction.

**Notifications**
- [ ] In-app **centre** with unread badge, read/unread, filter, and deep links (login required). Localised templates; one next action each; no sensitive data in text.
- [ ] Dedupe by `eventKey + recipient + channel`. Preferences screen (channels / quiet hours; opt-out respected). Non-in-app channels shown as "simulated" with a `queued → sent → delivered/failed` display.

**Talk to Saarthi**
- [ ] Persistent button (header + mobile bottom bar). **Full-screen voice overlay:** large mic, Listening / Speaking / Paused state in text, pause/stop/replay, transcript with edit, language, and a text input always present.
- [ ] **Context provider:** route, step, selected scheme, safe profile summary, validation errors, doc metadata, app status, language → passed to the mock AI adapter.
- [ ] Mock AI = intent router with **allow-listed tools** (`searchSchemes`, `explainRule`, `navigate`, `proposePatch`, `createChecklist`, `explainTracking`, `summarizeNotice`). Unknown intent → honest "I'm not sure" + official source link. **Refuses to invent criteria**; any other tool is denied.
- [ ] Page-level suggested questions per route.
- [ ] **Stuck detection:** 2 validation failures or 90 s idle → single dismissible offer per step; setting to disable.
- [ ] Label everywhere: **"Demo AI (offline)"** until a real key is configured.

**Done when:** the correction notice arrives as a notification → deep link → AI explains → revised draft → resubmitted as a new version.

---

### Phase 9 — Polish, Accessibility, Demo Prep (≈1 h)

**Accessibility pass (WCAG 2.2 AA)**
- [ ] Contrast check for orange `#C94A08` + white text (use a checker; darken if it fails, since it's right at the edge).
- [ ] Keyboard-only walkthrough of the whole demo path; logical tab order; visible focus.
- [ ] Labels/`aria-*` on mic, progress, status badges (**text + icon, never colour alone**), live regions for listening/uploading states.
- [ ] 200% zoom/reflow; Easy Mode text sizes; reduced-motion; no auto-playing speech; no timers.

**Responsive:** check 360 / 768 / 1024 / 1440, with no horizontal overflow, bottom nav on mobile, 48 px targets in Easy Mode.

**States:** loading skeleton, empty, error (says the fix, preserves data), offline banner + retry (`navigator.onLine`), stale data.

**Demo readiness**
- [ ] `npm run seed:demo` / **Reset demo** button restores synthetic state reproducibly.
- [ ] Demo personas: **Ramesh** (farmer, Marathi), **Savitri** (senior, pension path). Synthetic only.
- [ ] Rehearse the 3-minute script (PRD §10) twice. **Have a recorded/typed fallback** in case browser Marathi voice recognition misbehaves on the venue network.
- [ ] README: setup, scripts, env vars, architecture note (mock → real adapters), **known limitations** (deferred P1/P2, unverified scheme data, mock AI/gov adapters).
- [ ] Deploy to Vercel (set env flags `AI_MODE=mock`, `GOV_ADAPTER_MODE=sandbox`); confirm the build passes; test the deployed URL on a phone.

---

### Stretch (only after Phase 9 is demo-safe)

| Item | Notes |
|---|---|
| **Admin dashboard** (Reference C) | "Saarthi Administration" branding (**no emblem**), synthetic KPIs, application queue, funnel + barrier bar chart with **small-cell suppression** (hide groups < N), source/count/time range, "correlation ≠ causation" note. Sandbox officer actions labelled **Demo**. |
| Delay diagnosis | See Phase 8. |
| Benefits calculator | Sum compatible comparable cash benefits only; assumptions shown; no guaranteed payout. |
| Scheme compare | Side-by-side benefit/criteria/docs/process/source. |
| Notice interpreter | Paste text → deadlines + actions + uncertainty flags. |

---

## 4. Mock → Real Backend Migration Path (after the hackathon)

| Today (mock) | Later (real) |
|---|---|
| `services/auth.ts` fixed OTP | Supabase Auth + SMS provider, httpOnly cookies |
| Zustand-persisted synthetic data | Supabase Postgres + RLS (schema in PRD §7.1) |
| `services/mock/documents` | Private Storage bucket, quarantine, malware scan, LLM extraction |
| Mock AI adapter | Server-side Gemini with retrieval + schema-validated tools |
| Sandbox submit | Government adapter (`live / handoff / sandbox`), API Setu/DigiLocker with approval |
| Simulated notifications | Outbox worker + MSG91/Twilio/Resend/FCM |
| Synthetic analytics | `barrier_events` aggregation with suppression |

Because the UI only calls `services/*`, each row is a swap of one file, with no UI rewrite.

---

## 5. Definition of Done (today)

- [ ] Demo path runs start-to-finish without errors on desktop and a 360 px phone viewport.
- [ ] Eligibility engine unit tests pass.
- [ ] No console errors; `next build` passes; ESLint clean.
- [ ] All AI/gov/notification outputs are visibly labelled **Demo/Sandbox/Simulated**.
- [ ] No secrets committed; `.env.example` has placeholders only; `.env*` is gitignored.
- [ ] README lists deferred features and the unverified-data caveat.
- [ ] Accessibility checklist completed and noted.

---

## 6. Open Items to Resolve Early (first 30 min)

1. **Photography:** need licensed Indian stock images for the hero, dashboard banner and scheme cards. The PDF's generated images are only references.
2. **Scheme list:** which 6–8 schemes to seed? Proposal: PM-KISAN, Indira Gandhi National Old Age Pension, a Post-Matric Scholarship, PM Awas Yojana, Ayushman Bharat (PM-JAY), PM Ujjwala, plus 1–2 Maharashtra schemes. Criteria need verifying against official sources before they go into the seed file.
3. **Voice demo language:** confirm Marathi STT works on the demo browser/device; keep a typed fallback.
4. **Who builds what:** if there are 2+ people, split into **A: Phases 1–2, 6, 9 (shell, auth, dashboard, polish)** and **B: Phases 3–5, 7–8 (engine, docs, applications, tracking)**. Agree on the `services/` interfaces and the `Scheme` / `Profile` types first, so the work doesn't collide.
