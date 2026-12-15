"use client";
import { useEffect, useMemo, useState } from "react";
import { getAnalytics, type AnalyticsOptions, type AnalyticsReport } from "@/services/analytics";
import { observedPeople } from "@/services/admin-stats";
import { useAnalytics } from "@/store/analytics";
import { useApplications } from "@/store/applications";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";

export interface ReportState { report: AnalyticsReport | null; loading: boolean; error: boolean; reload: () => void }

/** Loads an aggregated, suppressed analytics report from the service. Observed data comes from this device's stores. */
export function useReport(opts: AnalyticsOptions): ReportState {
  const barriers = useAnalytics((s) => s.barriers);
  const apps = useApplications((s) => s.apps);
  const subjects = useProfile((s) => s.subjects);
  const locale = useSession((s) => s.locale);
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [nonce, setNonce] = useState(0);
  const key = JSON.stringify(opts);
  const people = useMemo(() => observedPeople(subjects, apps, locale), [subjects, apps, locale]);

  useEffect(() => {
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading flag for the async service call
    setLoading(true);
    setError(false);
    getAnalytics(JSON.parse(key) as AnalyticsOptions, { barriers, people })
      .then((r) => { if (live) { setReport(r); setLoading(false); } })
      .catch(() => { if (live) { setError(true); setLoading(false); } });
    return () => { live = false; };
  }, [key, barriers, people, nonce]);

  return { report, loading, error, reload: () => setNonce((n) => n + 1) };
}
