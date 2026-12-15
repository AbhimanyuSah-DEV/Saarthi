"use client";
import { useMemo } from "react";
import { DEMO_QUEUE, type QueueItem } from "@/data/demo-queue";
import { buildQueue } from "@/services/officer";
import { useAdminConfig } from "@/store/admin-config";
import { useApplications } from "@/store/applications";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";

/** Synthetic DEMO rows + real sandbox applications from this browser, with officer simulation overrides applied. */
export function useQueue(): QueueItem[] {
  const apps = useApplications((s) => s.apps);
  const subjects = useProfile((s) => s.subjects);
  const overrides = useAdminConfig((s) => s.officer);
  const language = useSession((s) => s.locale);
  return useMemo(() => buildQueue(DEMO_QUEUE, apps, subjects, overrides, language), [apps, subjects, overrides, language]);
}
