# Agent E progress (applications / audit / consent / submission / tracking / corrections)

Paused on request. `npx tsc --noEmit` shows no errors in any file listed under "Done" (checked at pause).

## 1. Done
Config / data
- `lib/config.ts` (GOV_ADAPTER_MODE, `submissionModes()`; live always disabled)
- `data/form-schemas.ts` (pension, scholarship, farmer, generic; `getFormSchema`)

Services (all compile; audit + form-assistant have vitest tests, 24 passing)
- `services/form-core.ts` (visibility, Zod validation, prefill with provenance, eligibility-fact ids, duplicate guard `guardStart`)
- `services/applications.ts` (startApplication, saveDraftMerged, attachDocument, gatherAudit, approveWithConsent, validConsent)
- `services/audit.ts` + `audit.test.ts`
- `services/ai/form-assistant.ts` + `form-assistant.test.ts`
- `services/submission.ts` (idempotency, sandbox timeout -> uncertain -> reconcile, handoff + record reference, handoff pack export)
- `services/tracking-core.ts` (timeline, nextAction, staleness, delay diagnosis, grievance draft, benefit reminders)
- `services/tracking.ts` (demo simulator, citizen update, withdraw, notice import, startCorrection, benefits, reminders)
- `services/notice.ts` (notice extraction mock + plain-language explanation)

UI
- `components/applications/`: badges.tsx, hooks.ts, help.ts, FormRenderer.tsx, DocAttachPanel.tsx, AiAssistPanel.tsx, ApplicationCard.tsx, AuditPanel.tsx
- Routes: `/apply`, `/applications`, `/applications/[id]/edit`, `/applications/[id]/audit`

## 2. Half-done / missing
- `lib/i18n/messages/applications.ts` is STILL EMPTY. Every `applications.*` key used in the code above is undefined (UI shows English fallback = raw key). Needs en/hi/mr. Collect keys with: grep -rhoE '"applications\.[A-Za-z0-9_.]+' services components/applications app | sort -u (dynamic keys: `applications.audit.issue.<code>`, `applications.audit.explain|suggest.<kind>`, `applications.apply.block.<reason>`, `applications.next.*`, `applications.sim.*`, `applications.corr.code.*`, `applications.audit.cat.*`).
- Not started: `/applications/[id]/preview` (+ consent panel, submission panel, print/PDF, read-aloud), `/applications/[id]` tracking page + `components/tracking/*` (Timeline, DemoSimulator, CitizenUpdateForm, DelayDiagnosis, BenefitRecords, receipt), `/applications/[id]/correction`, `/applications/[id]/grievance`.
- Not written: a submission/idempotency vitest (stores in node untested).

## 3. Next steps
1. Write the messages file (en/hi/mr) and verify no key is missing.
2. Preview page: render all fields (sensitive masked), attachments with version, authority, route; consent via `approveWithConsent`/`purposeText`; submission mode via `submissionModes()`; `submitApplication`, `reconcileSubmission`, `recordHandoffReference`, `buildHandoffPack`/`downloadText`; `.print-only` header + DEMO watermark; read aloud with `speak` (masked, on click).
3. Tracking page using `buildTimeline`, `staleness`, `nextAction`, `diagnoseDelay`, `simulatorSteps/runSimulatorStep`, `reportCitizenUpdate`, `canWithdraw/withdrawApplication`, `recordBenefit`, `pushBenefitReminders`, `pushDelayNotice`.
4. Correction page (`extractNotice`, `importNotice`, `explainNotice`, `startCorrection`) and grievance page (`draftGrievance`, `GRIEVANCE_PORTAL`; approval checkbox gates copy/download; never auto-file).
5. Run `npx tsc --noEmit`, `npx eslint` on own files, `npx vitest run services --pool=vmThreads`.

## 4. Shared-file edits
- Created `lib/config.ts` (contract allowed). No other shared files edited.
- Note: plain `npx vitest run` fails in this environment (pre-existing, even for the foundation test: "reading 'config'"); use `--pool=vmThreads`.
