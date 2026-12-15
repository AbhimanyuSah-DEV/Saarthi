"use client";
import { useCallback, useMemo } from "react";
import { usePathname } from "next/navigation";
import type { AiContext, ApplicationStatus } from "@/lib/types";
import { useSession } from "@/store/session";
import { useActiveAnswers, useProfile } from "@/store/profile";
import { useDocuments } from "@/store/documents";
import { useApplications } from "@/store/applications";
import { parseRouteIds } from "@/lib/ai/page-help-defaults";
import { maskSensitiveText } from "@/lib/ai/guardrails";
import { safeProfileSummary } from "@/services/dashboard";
import type { AssistantDeps } from "@/services/ai/assistant";

/** Visible validation messages on the current screen (`role="alert"` text inside <main>). Read only when the user asks for help. */
function readValidationErrors(): string[] {
  if (typeof document === "undefined") return [];
  const nodes = document.querySelectorAll<HTMLElement>("main [role='alert']");
  return [...nodes].map((n) => maskSensitiveText((n.textContent ?? "").trim()).text.slice(0, 160)).filter(Boolean).slice(0, 5);
}

/**
 * Builds the `AiContext` (PRD §4.8): route, step, active scheme / application (parsed from the URL), a SAFE profile summary
 * (no names, identifiers or sensitive fields), validation errors, document metadata (type + status only), application status, locale.
 * `getDeps` produces the full `AssistantDeps` at ask time so the values are fresh and nothing is observed in the background.
 */
export function useAssistantContext(): { ctx: AiContext; getDeps: (localeOverride?: AiContext["locale"]) => AssistantDeps; signedIn: boolean } {
  const pathname = usePathname();
  const locale = useSession((s) => s.locale);
  const user = useSession((s) => s.user);
  const answers = useActiveAnswers();
  const activeId = useProfile((s) => s.activeSubjectId);
  const docs = useDocuments((s) => s.docs);
  const apps = useApplications((s) => s.apps);

  const subjectId = activeId ?? user?.id ?? "";
  const subjectDocs = useMemo(() => docs.filter((d) => d.ownerId === subjectId), [docs, subjectId]);
  const subjectApps = useMemo(() => apps.filter((a) => user && a.ownerId === user.id && a.subjectId === subjectId), [apps, user, subjectId]);
  const ids = useMemo(() => parseRouteIds(pathname, typeof window !== "undefined" ? window.location.search : ""), [pathname]);
  const app = ids.applicationId ? subjectApps.find((a) => a.id === ids.applicationId) : undefined;

  const ctx = useMemo<AiContext>(() => ({
    route: pathname, step: ids.step, selectedSchemeId: ids.schemeId ?? app?.schemeId, applicationId: app?.id ?? ids.applicationId,
    locale,
    profileSummary: user ? safeProfileSummary(answers) : {},
    validationErrors: [],
    documentMeta: user ? subjectDocs.map((d) => ({ type: d.type, status: d.status })) : [],
    applicationStatus: app?.status as ApplicationStatus | undefined,
  }), [pathname, ids, app, locale, user, answers, subjectDocs]);

  const getDeps = useCallback((l?: AiContext["locale"]): AssistantDeps => ({
    locale: l ?? locale, signedIn: !!user, subjectId,
    ctx: { ...ctx, locale: l ?? locale, validationErrors: readValidationErrors() },
    answers: user ? answers : {}, vault: user ? subjectDocs : [], apps: user ? subjectApps : [],
  }), [ctx, locale, user, subjectId, answers, subjectDocs, subjectApps]);

  return { ctx, getDeps, signedIn: !!user };
}
