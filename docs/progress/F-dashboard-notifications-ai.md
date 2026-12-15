# Agent F: dashboard + notifications + Saarthi AI (progress)

## 1. Done (tsc + eslint clean for these files; vitest 112 passing across lib/ai + services)
- `/dashboard` (`app/(citizen)/dashboard/page.tsx`, `components/dashboard/*`): welcome banner (banner-ramesh for male/unknown, peach + family photo otherwise), next-required-task card (correction > draft > missing docs > profile > explore), profile completion, documents ("N of M required", chip "Read by Saarthi"), potentially matching schemes ("may qualify", no totals), recommended schemes (3, "Start application" -> `/apply?scheme=id`), application tracking, notifications preview, action tiles, "Continue where you left off", family subject banner/switcher (reuses `components/onboarding/SubjectSwitcher`), skeleton + one-action empty states, Easy mode (big next card + 3 tiles), `runReminderScan` on mount. Trilingual in `lib/i18n/messages/dashboard.ts`.
- `services/dashboard.ts` (pure: `computeDashboard`, `bannerKind`, `safeProfileSummary`).
- `services/notifications.ts`: templates + `notifyNewMatch/Deadline/MissingDocument/DocumentExpiring/DraftReminder/Receipt/Status/Correction/Delay/Decision/Disbursement/Renewal`, `runReminderScan`, `sendTestNotification` (+ test).
- AI: `lib/ai/guardrails.ts` (+test), `lib/ai/page-help-defaults.ts`, `services/ai/assistant.ts` (+test, Zod tool allow-list, en/hi/mr intents), `lib/i18n/messages/assistant.ts`, and the full `components/ai/*` (AssistantHost replaced: chat panel, voice mode, ReplyView, StuckNudge, `useAssistantContext`). Written but not manually exercised in a browser.

## 2. Missing / half-done
- `/notifications` page does NOT exist yet (dashboard + bell link to it, so it 404s). All `dashboard.ntf.*` strings are already written.
- Assistant overlay and voice mode have had no browser run-through (type-checked only); Marathi/Hindi copy needs native review.
- `notif:<id>` prompt ("Explain this") is supported by the host but nothing calls it until the page exists.

## 3. Next steps
1. Build `app/(citizen)/notifications/page.tsx` + `components/dashboard/NotificationCentre.tsx`: filters (all/unread/kind), mark read/unread/all, delete, `href` links, per-channel delivery chips with the simulated note, prefs (channels, frequency, quiet hours, `setProactiveHelp`), "Explain this" -> `openAssistant({prompt: "notif:"+id})`, test-notification button.
2. Browser check of the assistant (mobile sheet, desktop panel, voice mode, nudge).
3. Other areas should call `notifyX` from `services/notifications.ts` on triggers.

## 4. Shared-file edits
None. Note: `npx vitest run` needs `--pool=vmThreads` in this environment (default pools crash, including the existing engine test).
