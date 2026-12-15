# Saarthi — Product Requirements Document (PRD)

> **Tagline:** Har Kadam Aapke Saath
> **Event:** Root Probe Hackathon — 15 December 2026
> **Source:** `Saarthi_Complete_Product_and_Development_Blueprint.pdf` (v1.0)
> **Status:** Draft for build. Frontend-first, mock-backed, 1-day delivery window.

---

## 1. Overview

**Saarthi** is a citizen-first, multilingual (English / Hindi / Marathi) companion that helps people discover public welfare schemes they may qualify for, understand *why*, collect documents once, prepare applications, and track outcomes, with an AI assistant (text + two-way voice) that actively resolves obstacles.

It is **not** an official government portal. It never guarantees eligibility or approval, and it never claims government affiliation.

### 1.1 Problem (PS 04)
Citizens struggle to know which schemes apply and why applications get delayed.

Required outputs:
1. Scheme catalogue with source links and criteria
2. Eligibility guidance showing **met / unmet** criteria
3. Secure document checklists
4. Tracking with possible delay reasons
5. Accessible citizen interface

Always cite official sources **with dates**.

### 1.2 Root Probe hypothesis
The primary addressable root cause is a **lack of accessible, personalised, continuous guidance** across fragmented welfare services. This is a *working hypothesis*, not a verified finding. Do not present it as fact in the UI.

### 1.3 Success measures
| Measure | Definition |
|---|---|
| Completion rate | completed drafts / started drafts |
| Avoidable errors caught | issues flagged by pre-submission audit |
| Onboarding time | time from signup to profile complete |
| Correction resolution rate | corrections resolved / corrections requested |
| Ease of use | user-reported rating |

Record timestamps and denominators. Show **demo vs actual** data separately. Make no unmeasured reduction claims.

### 1.4 Hard limits (must be visible in product)
- Agency backlogs, approval, disbursement and official status are outside our control.
- Real submission/tracking only via authorised integrations. Otherwise: **Handoff** (official link) or **Sandbox** (labelled `DEMO`).
- AI document analysis is **never** labelled "official verification".

---

## 2. Users & Roles

| Role | Priority | Description |
|---|---|---|
| Anonymous visitor | P0 | Browses public catalogue, asks general questions |
| Citizen | P0 | Full journey: profile → match → documents → apply → track |
| Assisted service operator | P1 | Consent-scoped sessions on behalf of citizens |
| Platform administrator | P1 | Scheme rules, sources, templates, aggregated analytics |
| Demo officer | P1 (optional) | **Sandbox only**. No real authority implied |
| Trusted family member | P1 | Citizen-controlled scoped access |

### Primary persona
Ramesh, 62, a farmer from Maharashtra. Prefers Marathi, speaks more than he types, shares a phone with family, and is unsure what he qualifies for.

---

## 3. Primary Journey

```
Select language → Sign up → Choose manual/voice onboarding → Adaptive profile
→ Provisional scheme matching → Bulk document upload (optional) → Extraction/review
→ Personalised dashboard → Scheme detail → Manual or AI application
→ Audit → Full preview → Explicit consent → Sandbox submission/handoff
→ Tracking → Correction / renewal / benefit receipt
```

Navigation rules (all pages): predictable **Home / Back / Help**; drafts survive navigation and refresh; deep links open after login; unauthorised paths show a safe access error.

---

## 4. Functional Requirements

Priority: **P0** = essential vertical slice, **P1** = flagship innovation, **P2** = extended.
Each feature is "done" only when workflow, authorisation, error states and acceptance tests work.

### 4.1 Public website (P0)
- Nav: Home, Schemes, How it Works, Impact, Support, language selector, Login, Get Started, Talk to Saarthi.
- Sections: hero (photo + peach gradient + Hindi tagline), 3-step explainer, feature highlights (Voice-first, Multilingual, Personalised, Secure), population categories, example journey, accessibility/privacy, FAQ, final CTA, footer with sources and an **independent-platform disclaimer**.
- Language selection reachable **before** signup.

### 4.2 Authentication (P0)
- Mobile OTP (when configured), email/password or email OTP fallback, optional Google.
- OTP rate-limit, expiry, attempt caps; secure sessions; logout; recovery; role checks.
- **Demo accounts** use synthetic data and are isolated from real accounts.
- *Frontend phase:* mock auth with seeded demo users; UI and validation are final-quality.

### 4.3 Adaptive profile (P0)
- Fields: name, DOB/age, language, contact, state/district/residence, optional address, education/student status, employment/occupation, **individual vs household income** (distinct), family/dependents, marital/widow status, orphan status, disability, farming/landholding, existing benefits.
- Sensitive fields (caste/category, disability) are **optional, purpose-explained, never inferred**.
- **Dynamic branching:** student → course/institution; farmer → land status; senior → pension details; unemployed → work history only if needed.
- Explicit `unknown` / `skipped` values. **Blank ≠ No.** Prefer exact DOB and exact income; if only a range is known, mark the criterion uncertain.
- One question per screen with Back / Next / Skip, progress, read-aloud, voice answer, editable transcript.
- Manual ↔ AI mode switch without data loss. AI never asks for OTP/password.
- Completion based on *relevant* fields; may continue with incomplete profile (eligibility = provisional).
- Provenance per field: `self-reported | extracted | reviewed`, plus updated time. Edit / export / request deletion.

### 4.4 Scheme catalogue & eligibility engine (P0)
**Scheme record:** id, title, translations, department, jurisdiction, category, benefit (type/amount/frequency), eligibility rules, exclusions, required/alternative documents, deadline/rolling, processing timeline, official application URL, source URL, source date, last-checked date, version, reviewer, publication state. Unverified/expired content is flagged or hidden from recommendations.

**Categories:** pension, education, farming, healthcare, housing, disability, women/child, employment.

**Deterministic engine:**
- AND/OR groups; operators: `equals`, `in`, numeric bounds, date/age, presence, residency.
- Each condition returns `MET | UNMET | UNKNOWN` with **observed value, rule text, source**.
- Overall: any unmet mandatory → *does not currently match*; all mandatory met → *appears to match*; else → *more information needed*.
- Document readiness is separate from substantive eligibility unless the document is itself a rule.
- **AI explains, never decides.**

**Citizen UI:** search/filter (category, state, need, match status); detail tabs **Overview / Eligibility / Documents / How to Apply**; bookmark, compare, "why recommended".
**Benefits calculator (P1):** sum only compatible comparable cash benefits; separate in-kind, one-time, uncertain; show assumptions; never a guaranteed payout.

### 4.5 Bulk documents & vault (P0)
- After provisional matching: **union + dedupe** document requirements across relevant schemes → one checklist labelled required/optional/conditional with reason/source.
- Single multi-file drop zone + camera capture; per-file progress and retry; **Skip for now**.
- Pipeline: quarantine → MIME/signature/size validation → classify → extract → confidence/quality → compare vs profile → **editable review** → vault.
- PDF/JPG/PNG, 10 MB/file, configurable batch limit; reject suspicious files with explanation.
- Checks: type, missing pages, blur, duplicates, explicit expiry, name/DOB/address mismatch. Never infer authenticity. Never fabricate expiry. Mask ID and bank numbers in UI.
- Vault: type, upload date, validity, status (`uploaded | reviewed | needs attention | expired | missing`), view/download/delete/replace, **versioning**; one document may satisfy multiple requirements.
- Missing docs: alternatives, official acquisition steps, link, action checklist.
- *Frontend phase:* simulated pipeline with synthetic extraction results (including one deliberate mismatch for the demo).

### 4.6 Applications (P0)
- Manual and AI modes share **one versioned form schema** (field type, required, validation, conditional visibility, source mapping, doc requirements).
- Prefill from confirmed profile + extracted fields; editable; draft autosave/resume/progress.
- AI asks only missing questions and proposes **structured patches**; validation happens before save.
- **Pre-submission audit:** required/format/rule/document/duplicate checks; *blocking vs warning*; evidence + next step. Readiness score = completed applicable checks / applicable checks (**not** approval likelihood). Never alter facts to meet criteria.
- **Final preview:** full document, attachments, scheme, authority, route; edit, read-aloud (sensitive values masked by default), PDF download, approve.
- **Consent:** records purpose, exact snapshot/version, timestamp, actor. Any change **invalidates** consent. No silent submission.
- **Submission modes:** Authorised API (idempotency key) / Handoff (never called "submitted") / **Sandbox (visible `DEMO`)**.
- Failures: missing credentials disables live mode with explanation; network error preserves draft; duplicate prevention; no fake success.

### 4.7 Tracking, delays & recovery (P0 core / P1 diagnosis)
- **Lifecycle:** Draft → Ready for review → Consent recorded → Handoff/Submission pending → Submitted (confirmed source only) → Verification → Department review → Correction requested / Approved / Rejected → Disbursement pending → Benefit received / Closed (+ Withdrawn).
- Tracking screen: timeline, application ID, scheme, status, **source (official / citizen / demo)**, last update, next action, expected timeline, receipt. Show unknown status and stale timestamps. Never invent dates or agency reasons.
- **Delay diagnosis (P1):** separates *confirmed reasons*, *plausible explanations*, *unknowns*; corrective checklist; escalation path; draft grievance. No approval prediction.
- **Corrections (P1):** import notice (text/photo/PDF) → extract reason/deadline → plain-language explanation → revised draft linked to immutable original → re-consent.
- **After approval:** record benefit receipt, instalments, renewals; distinguish receipt from approval.

### 4.8 Saarthi AI & two-way voice (P0 shell / P1 depth)
- Persistent **Talk to Saarthi** button; page-level suggested questions; full-screen voice mode (large mic, listening/speaking state, pause/stop/replay, transcript).
- Languages: English, Hindi, Marathi. Text and manual fallback **always** available.
- Context given to AI: route, step, selected scheme, safe profile summary, validation errors, doc metadata, application status, language.
- Tools (allow-listed): search schemes, explain rule, navigate, propose patch, create checklist, summarise notice, explain tracking, draft grievance, find assistance.
- **Stuck detection:** 2 failures or 90 s inactivity (configurable) → one non-blocking offer per step; dismissible. No hidden monitoring; no inferring disability.
- Voice: STT → editable transcript → structured intent → confirm key fields → response → TTS. User starts/stops mic; permission explained; no audio retained; handles unsupported browser / denied mic / noise / offline.
- Guardrails: grounded in dated official passages + engine results; cite URL and checked date; admit uncertainty; reject prompt injection; confirm consequential edits and all submissions.
- *Frontend phase:* mock AI adapter returning scripted, schema-valid responses, UI labelled **"Demo AI (offline)"**.

### 4.9 Notifications (P0 in-app / P1 channels)
- P0: in-app centre, unread count, read/unread, deep links (login required).
- P1: SMS, WhatsApp, email, web push, read-aloud alerts. Per-user language/channel/frequency/quiet hours.
- Triggers: new match, deadline, missing/expiring doc, draft reminder, receipt, status update, correction, delay, approval/rejection, disbursement, renewal.
- Messages: what happened, why it matters, one next action. **No Aadhaar/bank numbers or sensitive details.**
- Outbox states: `queued → sent → delivered | failed`. Never mark delivered without provider confirmation. Simulated sends labelled in demo.

### 4.10 Additional citizen features (P1/P2)
Eligibility roadmap · Family profiles (per-person, consented) · Scam detector · Notice interpreter · Assistance locator · Life-event updates · Grievance assistant · Compare/save schemes · Low-internet mode (P2, never cache sensitive docs).

### 4.11 Operator portal (P1)
Dashboard, start session, lookup by invitation/reference (no Aadhaar search), scoped consent (view profile / upload docs / draft / view status; duration; purpose), active-consent banner with expiry, revoke anytime. Operator cannot approve on behalf of citizen.

### 4.12 Admin & root-cause analytics (P1)
- KPIs: registered citizens, drafts, confirmed submissions, status distribution, completion rate, open corrections.
- Scheme version management, source links, review dates, templates, audit, aggregated exports.
- Analytics: funnel (discovery → matching → draft → review → submitted → resolved), common-barrier bars, trends, document bottlenecks. **Suppress small cells**, no individual rankings, correlation ≠ causation.
- Demo officer workflow: queue, inspect synthetic application, request correction, simulate verify/approve/reject. IDs prefixed `DEMO`. **No Government emblem.** Branding: "Saarthi Administration" / "Demo Officer Workspace".

---

## 5. UI / Design Requirements

### 5.1 References
Three approved references in the PDF:
- **A** (p.6) Landing, signup, language, onboarding, upload, verifying, results, dashboard
- **B** (p.7) Citizen dashboard
- **C** (p.8) Admin portal

Match layout, tone, imagery style (realistic Indian photography). Do **not** copy: Government of India emblem or "Government Portal" label, weather widgets, mock benefit totals (e.g. ₹48,000), fake stats.

### 5.2 Design tokens
| Token | Value |
|---|---|
| Canvas | `#FFFCF8` |
| White | `#FFFFFF` |
| Peach | `#FFF0E4` |
| Orange (primary) | `#C94A08` *(verify white-text contrast)* |
| Green | `#165B38` |
| Pale green | `#EAF4E8` |
| Ink | `#18251F` |
| Muted | `#59665F` |
| Border | `#E7E5E0` |
| Error | `#A82D24` |

Radius 12–20 px, 8 px grid, 24–32 px desktop gaps, restrained shadows. Font: **Inter** + **Noto Sans Devanagari** fallback.

### 5.3 Layout
- Desktop sidebar 220–250 px; content max-width 1440 px.
- Breakpoints tested at **360 / 768 / 1024 / 1440**.
- Mobile: bottom nav (Home, Schemes, Applications, Help) + prominent voice button.
- **Easy Mode:** body 18–20 px, headings 28–40 px, touch targets ≥ 48 px, large action cards, minimal nav, one next action at a time, adjustable text size. **Standard Mode:** sidebar + compact dashboard. Same data and capabilities in both.
- One primary CTA per section.

### 5.4 Accessibility (release gate: WCAG 2.2 AA)
Contrast, keyboard order, screen-reader labels, zoom/reflow, reduced motion, visible focus, status via **text not colour alone**, no forced timers, no auto-playing speech, always a text/tap alternative to voice.

### 5.5 States & tone
Skeleton/plain loading; empty → one next action; errors state the fix and preserve data; offline banner + retry; plain respectful language; localised scripts, dates, amounts.

---

## 6. Non-Functional Requirements

### 6.1 Privacy & security
- Minimum necessary data; purpose shown before sensitive asks/uploads; skip and revoke supported.
- Don't claim end-to-end encryption unless implemented. Mask identifiers; redact logs; **no real citizen data in demo**.
- RLS on all citizen-owned data and private storage; server-side role/grant checks; audit sensitive operations.
- Secrets server-side only; **`.env.example` placeholders only; `.env*` in `.gitignore`**.
- AI output is untrusted: schema-validate, allow-list tools; no passwords/OTP in prompts.
- Validate all external input (Zod); safe error responses (no stack traces / internal paths).
- No `localStorage` for real tokens (use httpOnly cookies in the real backend).

### 6.2 Resilience
Server-side autosave, retry transient errors, idempotent submissions/uploads/notifications, offline states, backup/restore, separate demo/staging/prod data.

### 6.3 Retention
Allow export and deletion of documents/profile; retain application snapshots/audit only as appropriate and disclosed.

---

## 7. Technical Approach

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) + React + TypeScript |
| Styling | Tailwind CSS with token-driven theme |
| Validation | Zod |
| State | Zustand (demo persistence) / React Query for service calls |
| i18n | Lightweight dictionary (en / hi / mr) → upgradeable to `next-intl` |
| Voice | Browser Web Speech API (`SpeechRecognition`, `speechSynthesis`) with `en-IN`, `hi-IN`, `mr-IN` |
| Backend (later) | Supabase (Postgres/Auth/Storage + RLS), Gemini server-side, Vercel |
| Data layer | **Adapter interfaces** with mock implementations now; real ones later |

**Key architectural rule:** UI talks only to a typed `services/` layer (schemes, eligibility, profile, documents, applications, ai, notifications). Mock adapters today, Supabase/Gemini adapters later, with **zero UI changes**.

The eligibility engine is a **pure TypeScript module** (no I/O) so it runs identically in the browser and on the server.

### 7.1 Data model (target backend; see PDF §17)
`profiles`, `profile_answers`, `family_profiles`, `access_grants`, `schemes`, `scheme_versions`, `scheme_requirements`, `documents`, `document_versions`, `eligibility_runs`, `applications`, `application_versions`, `consents`, `submissions`, `status_events`, `notifications`, `notification_preferences`, `notification_outbox`, `support_sessions`, `barrier_events`, `audit_events`.
Foreign keys, unique constraints, indexes on owner/status/date, server-controlled timestamps, separate demo namespace.

### 7.2 API surface (target; PDF §18)
`/api/schemes`, `/api/eligibility/evaluate`, `/api/profile`, `/api/documents/batch`, `/api/applications[/:id/(draft|audit|preview|consent|submit|status|correction)]`, `/api/ai/(chat|voice)`, `/api/notifications`, `/api/access/grants`, admin endpoints.
Conventions: actor from session, schema validation, stable error codes, request IDs, idempotency keys, optimistic version checks, signed short-lived storage URLs.

### 7.3 Government adapters
Interface: `listSchemes`, `getRequirements`, `submit(snapshot, consent, idempotencyKey)`, `fetchStatus(externalRef)`, `handleWebhook(payload)`. Per-scheme capability flag: `live | handoff | sandbox`. **Never scrape authenticated portals or bypass CAPTCHA/OTP.**

---

## 8. Scope for the 1-Day Hackathon Build

The PDF is a full-product spec. **Today's delivery** is the frontend vertical slice, mock-backed, built around the judge demo narrative.

### 8.1 In scope (must ship)
1. Landing page + language selection (EN/HI/MR)
2. Signup/login (mock OTP, demo accounts)
3. Onboarding wizard (manual) with adaptive branching + voice mode (browser Web Speech)
4. Deterministic eligibility engine + ~6–8 seeded schemes with met/unmet/unknown evidence
5. Scheme catalogue, search/filter, detail tabs
6. Bulk document upload → simulated extraction → review (with one mismatch) → vault
7. Citizen dashboard (Easy/Standard modes)
8. AI application (mock AI adapter) + manual form, audit, preview, consent, **Sandbox submit with `DEMO` receipt**
9. Tracking timeline + simulated correction notification + in-app notification centre
10. Talk to Saarthi voice overlay
11. Responsive (360 / 768 / 1024 / 1440) + core accessibility

### 8.2 Stretch (if time allows, in order)
Admin dashboard (Reference C) with synthetic analytics · delay diagnosis · notice interpreter · benefits calculator · scheme compare.

### 8.3 Explicitly deferred
Real Supabase/Gemini/SMS/WhatsApp/DigiLocker/API Setu integration · operator portal · family access · scam detector · low-internet mode · live submission.
Track these openly in the README as **known limitations**.

### 8.4 Scheme data caveat
The PDF states candidate sources (myscheme.gov.in, serviceonline.gov.in, ministry portals) are **not verified**. Seeded schemes must carry `source_url`, `source_date`, `last_checked`, and a **"Demo data — verify against official guideline before relying"** flag. **Do not invent criteria, amounts or URLs.** Anything unverified is labelled unverified.

---

## 9. Acceptance Criteria (from PDF §21, scoped to today)

- [ ] New user picks Hindi/Marathi/English, signs up, resumes onboarding, switches language with no data loss.
- [ ] Voice assistant speaks questions, captures answers, shows an editable transcript; denied mic falls back to manual.
- [ ] Branching skips irrelevant questions; unknown/skipped sensitive fields never cause false eligibility.
- [ ] Rules tests cover boundaries, AND/OR, unknowns, jurisdiction, income, age; each result shows dated official evidence.
- [ ] Several files upload in one action; partial-failure retry works; mismatch and duplicate flagged; review is editable.
- [ ] Manual and AI drafts share one schema; profile prefilled; missing fields explained; preview editable; **edits invalidate consent**.
- [ ] Submit double-click cannot create duplicates; Handoff and Sandbox are visibly distinct from live.
- [ ] Status events keep original source/time; delay explanation separates confirmed vs possible; correction creates a new version.
- [ ] Notification dedupe works; opt-out honoured; deep link requires login.
- [ ] AI refuses invented criteria and unauthorised tool calls; no sensitive data in logs.
- [ ] No overflow at 360 px; keyboard, screen reader, contrast, large text, reduced motion and focus checked.
- [ ] Loading, empty, error, offline and stale states exist. Demo resets reproducibly. No real data or official claims.

### Definition of done
Working flow demonstrated · unit tests for the eligibility engine passing · manual a11y/security checks noted · source and demo limitations visible · incomplete P1/P2 tracked in README.

---

## 10. Judge Demo Narrative (target script, ~3 min)

1. Senior citizen opens Saarthi, selects **Marathi**, taps the mic.
2. Voice onboarding builds the profile; Saarthi surfaces possible **pension and healthcare** matches (worded as "may qualify").
3. Saarthi asks for **all** documents at once; user drops several files; **one shows a name mismatch**; AI explains and guides the fix.
4. Evidence-based eligibility shown: met / unmet / unknown with dated sources.
5. User picks **AI application**, reviews, uses read-aloud, gives explicit consent.
6. **Sandbox submission** returns a clearly labelled `DEMO-…` receipt.
7. A simulated **correction notice** arrives; AI explains it and prepares a revised draft.
8. (Stretch) Admin root-cause dashboard with synthetic events from the same journey.

**What judges should see:** one accessible journey; AI that solves obstacles beyond form filling; explainable deterministic eligibility; upload-once reuse; honest government-integration boundary; proactive communication; recurring-barrier analytics.

---

## 11. Open Questions / Risks

| # | Item | Mitigation |
|---|---|---|
| 1 | Official scheme criteria not verified | Label all seed data unverified; capture source/date per scheme |
| 2 | Marathi/Hindi STT/TTS quality varies by browser | Text/tap fallback always; test on Chrome; scripted demo fallback |
| 3 | Real AI keys not available | Mock AI adapter, labelled "Demo AI (offline)" |
| 4 | Reference images contain emblems/mock totals | Replace with Saarthi branding and computed values |
| 5 | One-day budget vs full spec | Strict P0 slice; P1 as stretch; document deferrals |
| 6 | Orange `#C94A08` vs white text contrast | Check against WCAG AA; darken if it fails |
| 7 | Photography assets for hero/dashboard | Use licensed/stock Indian photography; do not reuse the PDF's generated images without permission |
