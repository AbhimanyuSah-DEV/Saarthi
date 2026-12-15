# Agent G progress: admin portal + operator portal + consent/access grants

Status: PAUSED by coordinator. `npx tsc --noEmit` and `eslint` have NOT been run on any G file yet.
Vitest note: in this repo `npx vitest run <file>` fails for every test with "Cannot read properties of undefined (reading 'config')". Use `npx vitest run <file> --pool=vmThreads` (works; all G tests pass with it).

## 1. Routes and files done

Routes (under `app/`)
- `admin/layout.tsx` (AuthGuard admin+officer, AdminShell), `admin/page.tsx` (dashboard; officer is redirected to applications)
- `admin/applications/page.tsx` (Demo Officer Workspace, wrapped in Suspense)
- `admin/schemes/page.tsx`, `admin/schemes/[id]/page.tsx`

Libs / stores / services / data (all with tests where noted, tests pass)
- `lib/access-core.ts` (pure: checkScope, hasScopeIn, grantState, codes, contact matching), `lib/access.ts` (`hasScope(subjectId, granteeId, scope, now)` over the store), `lib/access.test.ts` (17 tests)
- `lib/roles.ts` (least-privilege matrix), `lib/scheme-workflow.ts` + test
- `store/access.ts` (grants, create, claim by code, revoke, `useCrossTabAccessSync`), `store/scheme-admin.ts`, `store/admin-config.ts` (templates, officer overrides, simulated role changes)
- `services/access.ts` (createGrant, revokeGrant, simulateCitizenRevoke, claimInvite with throttle, `authorize` gate, scoped readProfile/listDocuments/uploadDocument/listStatuses/listDrafts/createDraft/saveDraftFields, all audit-logged and re-checked after latency)
- `services/analytics.ts` + test (suppression in the service, complementary suppression, k clamped 2..50, funnel/barriers/doc bottlenecks/trends/cuts/insights, CSV), `data/synthetic-analytics.ts` (683 deterministic demo events), `services/admin-stats.ts` + test, `services/officer.ts` + test
- `data/demo-queue.ts` (46 synthetic DEMO rows), `data/notification-templates.ts` (12 trilingual defaults + validation)

Components (`components/admin/`)
- AdminShell (+AdminGate, officerCanOpen), StaffAccount (reusable by operator shell), parts (PageHeader, StatusBadge, KpiCard, DatasetToggle, SourceCaption, Panel), charts (StatusDonut, HBars, TrendLines), useQueue, useReport, DashboardView (+PublicationBadge), Drawer, ApplicationDrawer, OfficerWorkspace, SchemesAdmin, SchemeDetailAdmin

## 2. Half-done or missing

NOT STARTED
- `lib/i18n/messages/admin.ts` and `access.ts` are still EMPTY. Every `t("admin.*")` / `t("access.*")` used by the files above currently renders its raw key. This is the biggest gap (en + hi + mr needed).
- Admin pages + components: `/admin/analytics` (AnalyticsView), `/admin/templates`, `/admin/audit`, `/admin/roles`, `/admin/verification` (dirs exist, empty).
- Citizen access: `app/(citizen)/access/page.tsx`, `access/shared/[grantId]/page.tsx`, `components/access/*` (dir empty).
- Operator portal: `app/operator/layout.tsx`, `operator/page.tsx`, `operator/start/page.tsx`, `operator/session/[grantId]/page.tsx`, `components/operator/*` (OperatorShell, ConsentBanner, panels). Dirs exist, empty.
- `services/access.ts` documents/drafting: other agents' services now exist (`services/documents.ts`, `services/applications.ts`, `data/form-schemas.ts`, `components/applications/FormRenderer.tsx`); G currently writes to the stores directly. Optionally switch the operator draft panel to `getFormSchema` + `FormRenderer`.

UNVERIFIED
- All G .ts/.tsx files compile-unchecked (tsc, eslint not run). Likely fix-ups: unused imports (e.g. `Locale`/`useAdminConfig` leftovers in services/officer.ts, `Link`/`useMemo` style issues), the `Button` with empty-string children for icon-only buttons, `Field` render-prop typing, `ReactNode` title in `Drawer` aria-label.

## 3. Exact next steps
1. Run `npx tsc --noEmit` and `npx eslint components/admin services lib/access*.ts lib/roles.ts lib/scheme-workflow.ts store/access.ts store/scheme-admin.ts store/admin-config.ts data/demo-queue.ts data/synthetic-analytics.ts data/notification-templates.ts app/admin`; fix errors in G files only.
2. Write messages: grep keys with `grep -rhoE 't\("(admin|access)\.[^"]+"' app components services lib` plus dynamic ones (`admin.role.{citizen,operator,admin,officer}`, `admin.pub.*`, `admin.donut.*`, `admin.tab.*`, `admin.sort.*`, `admin.origin.*`, `admin.docstate.*`, `admin.corr.*`, `admin.event.*`, `admin.hist.*`, `admin.err.*`, `admin.schemes.err.*`, `admin.schemes.tab.*`, `admin.schemes.confirm.*`, `admin.schemes.{expired,retired}Done`, `admin.dataset.*`). Add a vitest that scans G files for `t("...")` keys and asserts en/hi/mr coverage.
3. Build `AnalyticsView` on `useReport` + `HBars`/`TrendLines` (funnel, barriers, doc bottlenecks, trends, cuts by scheme/stage/language/region, k selector, source/count/range captions via `SourceCaption`, "correlation not causation" note, insights from `report.insights` labelled AI-style rule-based, CSV via `toCsv`).
4. Build templates (edit + preview using `validateTemplateText`/`renderTemplate`, `useAdminConfig.setTemplate`), audit (from `useAnalytics.audit`, filter + CSV/JSON export), roles (`isGranted`, `toggleRole`, locked rows), verification (queue of `unverified`/stale schemes linking to `/admin/schemes/[id]`).
5. Build citizen `/access` (create grant form -> `createGrant`; show invite code once; list grants with countdown via `formatRemaining`, revoke via `revokeGrant`; activity log from audit events with `resourceId === grant.id`; "Shared with me" + enter code via `claimInvite` for the family account; read-only `/access/shared/[grantId]` using `listStatuses`/`readProfile`/`listDocuments`/`listDrafts`; guardian note; use `useCrossTabAccessSync`). Family demo contact: Priya, mobile 9000000003 (from `data/demo-users.ts`, offer as a chip).
6. Build operator portal (layout `AuthGuard roles={["operator"]}`, shell reusing `StaffAccount`, `SidebarNav`/`BottomNav`; dashboard, start by code, session page with active-consent banner + 1s tick re-checking `grantDenyReason`, per-scope panels calling only `services/access.ts` functions, "access ended" state, Demo "simulate citizen revoke" via `simulateCitizenRevoke`, no approve/submit controls).
7. Re-run the G vitest files with `--pool=vmThreads`, then tsc/eslint again.

## 4. Shared-file edits
- `lib/types.ts`: additive optional fields on `AccessGrant`: `grantorId?`, `inviteCode?`, `granteeContact?`, `acceptedAt?`.
- No other shared file was edited. `@/store/persist` registry used as-is (`register` + `persistOptions`) for new stores `access`, `scheme-admin`, `admin-config`.
