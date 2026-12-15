# Agent A (public site + auth) progress

## 1. Done (tsc --noEmit clean for my files; eslint NOT yet run)
Routes: `/` (landing), `/how-it-works`, `/impact`, `/support`, `/language`, `/signup`, `/verify`, `/login`, `/recover` (+ `?step=reset`), `/start`, `/help` (citizen hub).
Files:
- app/(public)/page.tsx, how-it-works/page.tsx, impact/page.tsx, support/page.tsx
- app/(auth)/language|signup|verify|login|recover|start/page.tsx
- app/(citizen)/help/page.tsx
- components/landing/: Hero, HowSteps, Highlights, Populations (+populationGroups.ts), Journey, Trust, Faq (FaqList accessible accordion), FaqSection, FinalCta, Section, PageHeader, ImpactLive, Portals, ResetDemo
- components/auth/: AuthParts (AuthCard, OtpInput, GoogleMark), authUtil.ts (useNextParam, usePendingOtp, authErrorText)
- services/auth.ts (OTP expiry 5 min, 5-attempt cap, 30 s resend cooldown, 3 sends/15 min, password lockout, roles, postLoginPath, loginDemo, resetPassword, logout)
- services/impact.ts (+ impact.test.ts), data/demo-users.ts (6 synthetic users, salted hashes only), lib/demo.ts (resetDemo, seedDemoPersona)
- lib/i18n/messages/landing.ts and auth.ts (en/hi/mr)

## 2. Half-done / missing / unverified
- eslint not run on any of my files (react-hooks purity / set-state rules may flag something).
- Nothing was visually checked at 360/768/1024/1440 (no dev server allowed). Check the hero, impact table/list and signup split panel.
- `npx vitest run` fails for ALL tests here (even lib/eligibility/engine.test.ts: "Cannot read properties of undefined (reading 'config')"), so services/impact.test.ts is unrun.
- Priya (trusted family) is not linked to Savitri via an access grant (store/access.ts is agent G's).
- Landing population cards all link to /schemes (no category filter). Help/support links to /help/*, /access are citizen-guarded and redirect to login when logged out.
- Demo-persona locale switch happens on demo login (intended, labelled on cards).

## 3. Next steps
1. `npx eslint app/(public) app/(auth) app/(citizen)/help components/landing components/auth services/auth.ts services/impact.ts lib/demo.ts data/demo-users.ts` and fix.
2. Click through: / -> /language -> /signup -> /verify (code 123456) -> /start -> /onboarding; /login demo chooser per role redirect; /recover; /impact counters; /support reset.
3. Review hi/mr copy with a native speaker; check Easy mode spacing.

## 4. Shared-file edits
None (all additive in owned files; messages landing.ts/auth.ts were my own namespaces).
