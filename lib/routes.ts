/** Central route table so feature areas link consistently. */
export const ROUTES = {
  home: "/", schemes: "/schemes", howItWorks: "/how-it-works", impact: "/impact", support: "/support",
  language: "/language", signup: "/signup", login: "/login", verify: "/verify", start: "/start",
  dashboard: "/dashboard", onboarding: "/onboarding", onboardingResults: "/onboarding/results",
  mySchemes: "/my-schemes", apply: "/apply", applications: "/applications", documents: "/documents",
  profile: "/profile", family: "/family", notifications: "/notifications", help: "/help",
  compare: "/compare", benefits: "/benefits", roadmap: "/roadmap", access: "/access",
  helpScam: "/help/scam", helpNotice: "/help/notice", helpAssistance: "/help/assistance",
  operator: "/operator", admin: "/admin",
  scheme: (id: string) => `/schemes/${id}`,
  application: (id: string) => `/applications/${id}`,
  applicationEdit: (id: string) => `/applications/${id}/edit`,
  applicationAudit: (id: string) => `/applications/${id}/audit`,
  applicationPreview: (id: string) => `/applications/${id}/preview`,
  applicationCorrection: (id: string) => `/applications/${id}/correction`,
  applicationGrievance: (id: string) => `/applications/${id}/grievance`,
} as const;

/** Only allow same-origin relative redirects (prevents open redirects via ?next=). */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
