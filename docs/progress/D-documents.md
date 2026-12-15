# Agent D (bulk documents + vault): progress at pause

State: everything written compiles (`npx tsc --noEmit` shows no errors in my files), eslint is clean on my files,
`lib/doc-analysis.test.ts` passes (14 tests). NOT yet exercised in a browser (no dev server allowed).

## 1. Done
Routes (app/(citizen)/documents/): `page.tsx` (vault + checklist tabs), `upload/page.tsx`, `[id]/page.tsx` (review, `?review=queue`).
Libs: `lib/doc-limits.ts` (limits, MIME+ext+magic-byte validation, batch limit), `lib/doc-analysis.ts` (classify, name/DOB/address compare,
Laplacian blur metric, explicit-expiry parsing, masked extraction fixtures), `lib/doc-analysis.test.ts`.
Services: `services/documents.ts` (pipeline: processBatch, retryFile, replaceDocument, getDocumentForRequirement, saveReview, changeDocType,
reviewQueue, deleteDocument, downloadVersion, explainIssue, syncDocumentNotifications, trackMissingOnce, DigiLockerAdapter),
`services/doc-samples.ts` (canvas sample files: name mismatch Patil/Patel, blurry image, income cert with explicit expiry).
Store: `store/doc-actions.ts` (persisted action checklist).
Components (components/documents/): useVault, badges, ChecklistPanel, UploadPanel, FileQueue, CameraTray, DigiLockerCard, SubjectBanner,
ReviewScreen, FieldEditor, IssueCard, ReplaceButton, VersionHistory, PreviewModal, DocCard, MissingPanel (+ActionList), RequirementMap,
VaultView, pageHelp.
i18n: `lib/i18n/messages/documents.ts` (en/hi/mr, 248 keys each, parity checked).

## 2. Half-done / missing
- No browser verification of: canvas sample generation, blur threshold (BLUR_VARIANCE_THRESHOLD = 80 was reasoned, not measured),
  camera capture on a phone, drag-drop, 360/768/1024/1440 layouts, Easy mode sizes.
- No unit tests for services/documents.ts (DOM/store dependent). No component tests.
- Vitest in this checkout only runs with `--pool=vmThreads` (default pool fails for every test file, including engine.test.ts).
- Marathi/Hindi copy should get a native-speaker pass.

## 3. Next steps
1. Open /documents/upload as a demo citizen: click "Use sample documents (demo)"; expect 5 files, last one fails once (Retry works),
   blurry address proof flagged, bank passbook name mismatch (Patil vs Patel), income certificate expiring notification.
2. Tune BLUR_VARIANCE_THRESHOLD if the sharp sample is flagged or the blurry one is not.
3. Walk review flow (?review=queue), replace (new version), delete confirm, to-do list, switching family subject (vault must change).
4. Check layouts + Easy mode; run `npx tsc --noEmit` and eslint again after other agents land.

## 4. Shared-file edits
- `lib/types.ts`: added optional `pages?: number` to `DocumentVersion`.
- `store/documents.ts`: added `setExpiry(docId, expiresAt)` action.
- Risk to report: `rehydrateAll()` only rehydrates stores already imported when Providers mounts. `useVault.ts` therefore rehydrates
  documents / doc-actions / analytics / notifications itself (`useDocStoresReady`). Other areas using lazily-loaded stores may need the same.
