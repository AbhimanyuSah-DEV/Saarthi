"use client";
import { apiJson, canCallApi } from "./api-client";
import { useSession, type TextSize } from "@/store/session";
import { useProfile } from "@/store/profile";
import { useDocuments } from "@/store/documents";
import { useApplications } from "@/store/applications";
import { useNotifications } from "@/store/notifications";
import { useAccess } from "@/store/access";
import { useBookmarks } from "@/store/bookmarks";
import { useAdminConfig } from "@/store/admin-config";
import { useSchemeAdmin, type SchemeRecord } from "@/store/scheme-admin";
import { useAnalytics } from "@/store/analytics";
import type {
  AccessGrant, AppNotification, Application, AuditEvent, Locale, NotificationPrefs, SessionUser, SubjectProfile, UiMode, VaultDocument,
} from "@/lib/types";

interface SessionResp {
  user: SessionUser | null;
  preferences: {
    locale: Locale;
    uiMode: UiMode;
    textSize: TextSize;
    onboardingMode: "manual" | "voice";
    proactiveHelp: boolean;
  } | null;
}

/**
 * Hydrates client Zustand stores from the authenticated server session & database.
 * Runs after mount in Providers and immediately after login/signup/demo-switch.
 */
export async function hydrateFromServer(): Promise<SessionUser | null> {
  if (!canCallApi()) return useSession.getState().user;

  const sess = await apiJson<SessionResp>("/api/auth/session");
  if (!sess.ok) return useSession.getState().user;

  const user = sess.data.user;
  if (!user) {
    // Clear stale client user if server cookie is absent/expired
    if (useSession.getState().user) {
      useSession.getState().logout();
    }
    return null;
  }

  useSession.getState().login(user);
  if (sess.data.preferences) {
    const p = sess.data.preferences;
    useSession.setState({
      locale: p.locale,
      uiMode: p.uiMode,
      textSize: p.textSize,
      onboardingMode: p.onboardingMode,
      proactiveHelp: p.proactiveHelp,
    });
  }

  // Parallel hydration of role-appropriate domain stores
  const tasks: Promise<void>[] = [];

  if (user.role === "citizen") {
    tasks.push(
      apiJson<{ subjects: Record<string, SubjectProfile> }>("/api/profile").then((r) => {
        if (r.ok && Object.keys(r.data.subjects).length > 0) {
          const curActive = useProfile.getState().activeSubjectId;
          const active = curActive && r.data.subjects[curActive] ? curActive : user.id;
          useProfile.setState({ subjects: r.data.subjects, activeSubjectId: active });
        }
      }),
      apiJson<{ docs: VaultDocument[] }>(`/api/documents?subjectId=${encodeURIComponent(user.id)}`).then((r) => {
        if (r.ok) {
          // Keep docs for dependents too if present; replace docs for user.id
          useDocuments.setState((s) => {
            const others = s.docs.filter((d) => d.ownerId !== user.id);
            return { docs: [...r.data.docs, ...others] };
          });
        }
      }),
      apiJson<{ apps: Application[] }>("/api/applications").then((r) => {
        if (r.ok) {
          useApplications.setState({ apps: r.data.apps });
        }
      }),
      apiJson<{ items: AppNotification[]; prefs: NotificationPrefs }>("/api/notifications").then((r) => {
        if (r.ok) {
          useNotifications.setState({ items: r.data.items, prefs: r.data.prefs });
        }
      }),
      apiJson<{ schemeIds: string[] }>("/api/schemes/bookmarks").then((r) => {
        if (r.ok) {
          useBookmarks.setState((s) => ({ byUser: { ...s.byUser, [user.id]: r.data.schemeIds } }));
        }
      }),
    );
  }

  if (user.role === "citizen" || user.role === "operator") {
    tasks.push(
      apiJson<{ grants: AccessGrant[]; checklists: Record<string, string[]> }>("/api/access/grants").then((r) => {
        if (r.ok) {
          useAccess.setState({ grants: r.data.grants, checklist: r.data.checklists });
        }
      }),
    );
  }

  if (user.role === "admin" || user.role === "officer") {
    tasks.push(
      apiJson<{ overrides: Record<string, never> }>("/api/officer/queue").then((r) => {
        if (r.ok && r.data.overrides) {
          useAdminConfig.setState((s) => ({ ...s, officer: r.data.overrides }));
        }
      }),
    );
  }

  if (user.role === "admin") {
    tasks.push(
      apiJson<{
        schemeRecords?: Record<string, SchemeRecord>;
        templates?: Record<string, never>;
        roleOverrides?: Record<string, boolean>;
        audit?: AuditEvent[];
      }>("/api/admin/overview").then((r) => {
        if (r.ok) {
          if (r.data.schemeRecords && Object.keys(r.data.schemeRecords).length > 0) {
            useSchemeAdmin.setState({ records: r.data.schemeRecords });
          }
          useAdminConfig.setState((s) => ({
            ...s,
            templates: r.data.templates ?? s.templates,
            roleOverrides: r.data.roleOverrides ?? s.roleOverrides,
          }));
          if (r.data.audit && r.data.audit.length > 0) {
            useAnalytics.setState((s) => ({ ...s, audit: r.data.audit! }));
          }
        }
      }),
    );
  }

  await Promise.allSettled(tasks);
  return user;
}
