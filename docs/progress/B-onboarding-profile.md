# Agent B progress: onboarding + profile + family + voice UI (paused by coordinator)

## 1. Routes and files done (tsc clean for all my files)
Routes: `/onboarding`, `/onboarding/results`, `/profile`, `/family` (under `app/(citizen)/`).
- Data/logic: `data/questions.ts` (graph, branching, voice parser per question, raw<->answer), `data/answer-parsers.ts` (en/hi/mr numbers, yes/no, intents, dates, phone, names, option matching), `data/states.ts`.
- Tests (95 passing): `data/answer-parsers.test.ts`, `data/questions.test.ts`.
- Service: `services/profile.ts` (saveAnswer, skipQuestion, computeMatches/matchSummary, summariseChanges, notifyMatches, consent/export/deletion, life events, family CRUD).
- Voice: `components/voice/MicButton.tsx`, `TranscriptEditor.tsx`, `VoiceStatus.tsx` (existing `useVoiceInput.ts` untouched).
- Onboarding UI: `components/onboarding/` OnboardingWizard, QuestionScreen, QuestionInput, DobInput, IncomeInput, VoiceAnswer, ReadAloudButton, Stepper(+MobileProgress), ReviewStep, ProfileSummary, SummaryRow, MatchResults, SchemeMatchCard, ProfilePage, LifeEvents, FamilyManager, MemberCard, MemberForm, SubjectSwitcher (exports SubjectSwitcher, ConfirmSubjectModal, needsSubjectConfirm, useActiveSubject, useOwnedSubjects, ActiveSubjectBanner), ActiveSubjectBanner, useSubject.
- Pages: the four `page.tsx` files above.
- i18n: `lib/i18n/messages/onboarding.ts` (en/hi/mr, ~230 keys).

## 2. Half-done or not yet verified
- NOT run: `npx eslint` on my files (possible react-hooks lint hits: `currentRef.current = currentId` in render in OnboardingWizard, setState-in-effect patterns in VoiceAnswer/QuestionScreen).
- NOT run: i18n key coverage check (every `t("onboarding.*")` used, incl. dynamic keys `onboarding.mic.*`, `voice.fail.*`, `err.*`, `prov.*`, `rel.*`, `verify.*`, `gender.*`, `voice.status.*`, exists in en/hi/mr). Static keys were grepped and written; dynamic ones written but unchecked.
- NOT manually exercised in a browser (cannot run next dev): resume after refresh, mode switch, voice flow, results animation, demo path "add daughter -> Sukanya Samriddhi".
- Family "Start application" links to `/apply?scheme=<id>` (assumes area E reads `scheme` query param; unconfirmed).
- Test runner note: default vitest pool fails in this env (`Cannot read properties of undefined (reading 'config')`, also for the foundation engine test); use `npx vitest run <files> --pool=vmThreads`.

## 3. Exact next steps
1. `npx eslint components/onboarding components/voice services/profile.ts data lib/i18n/messages/onboarding.ts "app/(citizen)/onboarding" "app/(citizen)/profile" "app/(citizen)/family"` and fix.
2. Script-check i18n keys (grep `onboarding\.[a-zA-Z_.-]+` in my files vs the three locale objects).
3. Re-run `npx vitest run data --pool=vmThreads` and `npx tsc --noEmit`.
4. Review pass of a11y/360px layout in code (Stepper hidden below lg, MobileProgress shown), Easy-mode tap targets.
5. Optionally register page help via `registerPageHelp` for `/onboarding` and `/profile`.

## 4. Shared-file edits (additive)
- `lib/profile-fields.ts`: added `occupation` FieldDef (relevant when employed/self_employed); `profileCompletion` now treats exact `age` as satisfying `dob` and `*IncomeRange` as satisfying the exact income field.
