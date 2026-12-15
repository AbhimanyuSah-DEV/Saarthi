# Agent H progress: help tools + low-internet mode (PAUSED)

## 1. Done (written to disk)
Pure logic + tests (all pass with `npx vitest run <file> --pool=vmThreads`; plain `vitest run` crashes in this env for every test file, including the existing engine test):
- `lib/scam-domains.ts`, `lib/scam-heuristics.ts`, `lib/scam-heuristics.test.ts` (13 tests)
- `lib/notice-glossary.ts`, `lib/notice-parser.ts`, `lib/notice-parser.test.ts` (11 tests)
- `lib/compress-image.ts`, `lib/compress-image.test.ts` (3 tests)
Data / service / stores:
- `data/assistance-centres.ts` (7 categories, all `verified:false`, no invented contacts; 36 Maharashtra districts; `mapsSearchUrl`)
- `services/help.ts` (`analyzeScam`, `interpretNotice`, mock `extractScamTextFromImage` / `extractNoticeFromFile`, `matchApplications`, `buildSummary`)
- `store/prefs.ts` (`usePrefs`, `useLowData`, `setLowData`, `useOfflineReady`), `store/help-checklists.ts`
PWA / low-internet:
- `public/sw.js` (allow-list public pages + explicit exclusion list), `public/icon.svg`, `public/icon-maskable.svg`, `app/manifest.ts`, `app/offline/page.tsx` (server-rendered en/hi/mr)
- `components/help/ServiceWorkerRegister.tsx` (prod-only registration)
UI components (`components/help/`): `useOnline.ts`, `OfflinePill.tsx`, `LowDataToggle.tsx`, `SmartImage.tsx`, `PlainUrl.tsx`, `FileDrop.tsx`, `page-help.ts` (registerPageHelp x3), `HelpToolShell.tsx`, `scam/ScamDetector.tsx`, `scam/ScamResult.tsx`, `notice/NoticeInterpreter.tsx`, `notice/NoticeResult.tsx`, `notice/HighlightedText.tsx`, `notice/ChecklistPanel.tsx`, `assistance/AssistanceLocator.tsx`, `assistance/CategoryCard.tsx`, `assistance/HumanSupport.tsx`
Routes: `app/(citizen)/help/scam/page.tsx`, `help/notice/page.tsx`, `help/assistance/page.tsx`, `app/offline/page.tsx`, `app/manifest.ts`.

## 2. Missing / unverified
- **`lib/i18n/messages/help.ts` is STILL THE EMPTY STUB.** The full en/hi/mr write failed (command too long for the shell), so every `help.*` string currently falls back to its raw key. The UI is therefore not usable until this is filled.
- Not yet run: `npx tsc --noEmit`, `npx eslint` on my files (known to-do: simplify the redundant `SCHEMES.find(...)?.id ? schemeTitle(id) : id` in `NoticeResult.tsx`; check `<img>` eslint-disable comment in `SmartImage.tsx`; unused imports).
- No test yet for `services/help.ts` (buildSummary must not return raw keys once messages exist).
- Not browser-tested (forbidden: no dev/build).

## 3. Exact next steps
1. Write `lib/i18n/messages/help.ts` (use the Write tool with a file, not a shell heredoc). Keys required = every `t("help.*")` in `components/help/**`, `services/help.ts`, `app/offline/page.tsx`. Dynamic families: `help.err.{empty,too_long,unsupported_type,too_large,invalid}`, `help.tool.{scam,notice,assistance}.{title,short}`, `help.scam.sig.<code>` + `help.scam.sigx.<code>` for all 29 `ScamSignalCode` values, `help.scam.act.{verify_official,dont_click,dont_share,keep_evidence,report_cybercrime,contact_bank_if_paid,block_sender}`, `help.scam.level.{few,some,strong}.{title,body}`, `help.scam.linkStatus.{none,matches,differs}`, `help.scam.channel.{unknown,sms_name,sms_number,whatsapp,email,call,other}`, `help.scam.tip1..4`, `help.notice.sum.out.{rejection,correction,verification,suspension,approval_mention,unknown}`, `help.notice.actionType.{payment,update_kyc,link_aadhaar,fix_bank,life_certificate,appeal,correct_application,submit_docs,visit_office,contact}`, `help.notice.idle.{a,b,c,d}`, `help.offlinePage.{title,body,privacy,retry}`. Grep command to list keys: `grep -rhoE "t\(\`?\"?help\.[A-Za-z0-9_.\${}]+"`. Required wording: "Few/Some/Strong warning signs"; never "safe/verified/approved".
2. `npx tsc --noEmit`, then `npx eslint` on `components/help services/help.ts store/prefs.ts store/help-checklists.ts lib/*.ts data/assistance-centres.ts app/offline "app/(citizen)/help"`; fix findings.
3. Add a small vitest for `buildSummary` / `matchApplications`.
4. Ask agent A to link `ROUTES.helpScam/helpNotice/helpAssistance` from `/help` and optionally place `<LowDataToggle/>` (exported from `components/help/LowDataToggle.tsx`).

## 4. Shared-file edits
- `components/layout/Providers.tsx`: added import + `<ServiceWorkerRegister />` (additive, one line + import).
- Nothing else shared was changed.
