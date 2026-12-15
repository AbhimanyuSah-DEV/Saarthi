# Agent C (schemes) progress, paused on coordinator request

## 1. Done (written; `npx tsc --noEmit` showed no errors in my files at last run)
Pure logic + tests (vitest passed earlier: benefits 10/10, roadmap 9/9, parser/search tests written and passing when vitest ran; vitest was intermittently failing with "reading 'config'" while another agent touched node_modules, so re-run):
- `lib/benefits.ts`, `lib/benefits.test.ts`
- `lib/roadmap.ts`, `lib/roadmap.test.ts`
- `services/schemes.ts` (list/get/getByIds/getSchemeWithEligibility, filterSchemes, parseNlQuery, searchSchemes, chipsToQuery, chipLabel, NEEDS), `services/schemes.test.ts`
- `store/bookmarks.ts` (persisted per-user saved ids + compare selection, max 3)

Components (`components/schemes/`): helpers.ts, useMatches.ts, track.ts (trackBarrier unknown_criterion), pageHelp.ts (registerPageHelp suggestions, trilingual),
seedText.ts (hi/mr for seed doc reasons and apply steps), MatchBadge.tsx, UnverifiedFlag.tsx, BookmarkButton.tsx, CompareToggle.tsx, CompareTray.tsx,
SchemeCard.tsx, SubjectBanner.tsx, SchemesCatalogue.tsx, SchemeDetail.tsx, OverviewTab.tsx, EligibilityTab.tsx, DocumentsTab.tsx, ApplyTab.tsx,
ConditionRow.tsx, MySchemes.tsx, CompareView.tsx, BenefitsView.tsx, RoadmapView.tsx

Routes (thin wrappers): `app/(public)/schemes/page.tsx`, `app/(public)/schemes/[id]/page.tsx`, `app/(citizen)/my-schemes/page.tsx`,
`app/(citizen)/compare/page.tsx`, `app/(citizen)/benefits/page.tsx`, `app/(citizen)/roadmap/page.tsx`

## 2. Half-done / missing
- **`lib/i18n/messages/schemes.ts` is STILL EMPTY.** Every `schemes.*` key used by the components is missing, so the UI would show raw keys. This is the main blocker.
- ESLint errors left (react-hooks/set-state-in-effect plus unused imports). My last patch script failed on a quoting error, so none of it was applied:
  - `SchemesCatalogue.tsx`: `load()` calls setState inside an effect (move setLoadError into the then/catch; retry handler sets it); the `setDraft(qParam)` effect and the `setDraft(voice.transcript)` effect should become the render-phase pattern (`if (prev !== value) { setPrev(value); setDraft(value) }`), with `useVoiceInput` declared before them.
  - `CompareView.tsx`: remove `setError(false)` from the effect body (do it in the `.then`); remove unused `MAX_COMPARE` import.
  - `ConditionRow.tsx`: remove unused `seedText` import. `RoadmapView.tsx`: remove unused `Card` import.
- Not yet verified: eslint after fixes; vitest re-run for the three test files; the `Select` / `Button type="submit"` usage in SchemesCatalogue.
- Seed gaps (not mine): all 15 schemes have `benefit.certain:false`, so the benefits calculator sums nothing on real data (tests use fixtures); `verificationNote` is English only (shown in a details block).

## 3. Exact next steps
1. Write `lib/i18n/messages/schemes.ts` with en/hi/mr for every key. Get the list with `grep -rhoE '"schemes\.[A-Za-z0-9_.]+' components/schemes app services | sort -u`. That includes dynamic keys: `schemes.need.<senior|farmer|student|woman|widow|girl|pregnant|lpg>`, `schemes.btype.<cash|in-kind|insurance|one-time|service>`, `schemes.cap.<live|handoff|sandbox>`, `schemes.empty.<qualify|info|saved|not>`, `schemes.emptyBody.<same>`, `schemes.assume.a1..a5`, `schemes.tab<Overview|Eligibility|Documents|Apply>`. A tuple-per-key map (`[en, hi, mr]`) keeps the three locales in sync.
2. Apply the lint fixes listed above, then run `npx eslint components/schemes services store/bookmarks.ts lib/benefits.ts lib/roadmap.ts "app/(public)/schemes" "app/(citizen)/{my-schemes,compare,benefits,roadmap}"`.
3. `npx tsc --noEmit` (ignore other agents' errors), `npx vitest run lib/benefits.test.ts lib/roadmap.test.ts services/schemes.test.ts`.
4. Final pass: wording check (never "eligible/approved"), Easy-mode tap targets, 360px overflow, nav links to `/my-schemes`, `/benefits`, `/roadmap` and `/compare` (owned by F/CitizenShell if wanted).

## 4. Shared-file edits
None. Everything is in my own files. Additive notes: `/compare`, `/benefits`, `/roadmap` and `/my-schemes` sit in the `(citizen)` group, so they require login; `/schemes` and `/schemes/[id]` are public. The compare tray links to `/compare?ids=a,b,c`. "Start application" links to `/apply?scheme=<id>` (owned by E).
