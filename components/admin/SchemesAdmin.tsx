"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/Feedback";
import { Select } from "@/components/ui/Form";
import { Button } from "@/components/ui/Button";
import { PageHeader, Panel } from "./parts";
import { PublicationBadge } from "./DashboardView";
import { useT } from "@/lib/i18n/useT";
import { useHydrated } from "@/store/persist";
import { recordOrSeed, useSchemeAdmin } from "@/store/scheme-admin";
import { SCHEMES } from "@/data/schemes.seed";
import { ageInDays, STALE_AFTER_DAYS } from "@/lib/scheme-workflow";
import type { SchemePublication } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export function SchemesAdmin() {
  const { t, tx, locale } = useT();
  const hydrated = useHydrated();
  const records = useSchemeAdmin((s) => s.records);
  const [filter, setFilter] = useState<"" | SchemePublication>("");
  const rows = useMemo(() => SCHEMES.map((s) => ({ seed: s, rec: recordOrSeed(s, records[s.id]) })).filter((r) => !filter || r.rec.publication === filter), [records, filter]);
  if (!hydrated) return <PageSkeleton />;
  return (
    <div>
      <PageHeader title={t("admin.schemes.title")} subtitle={t("admin.schemes.subtitle")} />
      <Panel
        action={
          <label className="flex items-center gap-2 text-sm"><span className="font-semibold">{t("admin.schemes.filter")}</span>
            <Select value={filter} onChange={(e) => setFilter(e.target.value as "" | SchemePublication)} className="w-auto min-w-40">
              <option value="">{t("admin.schemes.all")}</option>
              {(["unverified", "published", "expired", "retired"] as const).map((p) => <option key={p} value={p}>{t(`admin.pub.${p}`)}</option>)}
            </Select>
          </label>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <caption className="sr-only">{t("admin.schemes.title")}</caption>
            <thead><tr className="border-b border-line text-xs text-muted">
              <th scope="col" className="py-2 pr-3 font-semibold">{t("admin.col.scheme")}</th><th scope="col" className="py-2 pr-3 font-semibold">{t("admin.schemes.version")}</th>
              <th scope="col" className="py-2 pr-3 font-semibold">{t("admin.col.status")}</th><th scope="col" className="py-2 pr-3 font-semibold">{t("admin.schemes.reviewer")}</th>
              <th scope="col" className="py-2 pr-3 font-semibold">{t("admin.fresh.checked")}</th><th scope="col" className="py-2 font-semibold"><span className="sr-only">{t("admin.col.actions")}</span></th>
            </tr></thead>
            <tbody>
              {rows.map(({ seed, rec }) => {
                const age = ageInDays(rec.checkedAt);
                return (
                  <tr key={seed.id} className="border-b border-line/60 hover:bg-peach/30">
                    <td className="py-2.5 pr-3"><Link href={`/admin/schemes/${seed.id}`} className="font-semibold hover:underline">{tx(rec.title)}</Link><p className="text-xs text-muted">{t(`cat.${seed.category}`)} · {t(`jur.${seed.jurisdiction}`)}</p></td>
                    <td className="py-2.5 pr-3 tabular-nums">v{rec.version}{rec.draft && <span className="ml-1.5 rounded bg-info-soft px-1.5 py-0.5 text-xs font-semibold text-info">{t("admin.schemes.draftBadge")}</span>}</td>
                    <td className="py-2.5 pr-3"><PublicationBadge state={rec.publication} /></td>
                    <td className="py-2.5 pr-3">{rec.reviewer}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{formatDate(rec.checkedAt, locale)}{age > STALE_AFTER_DAYS && <span className="ml-1 text-xs font-semibold text-warn">{t("admin.schemes.stale")}</span>}</td>
                    <td className="py-2.5 text-right"><Button size="sm" variant="secondary" href={`/admin/schemes/${seed.id}`} aria-label={`${t("admin.schemes.manage")} ${tx(rec.title)}`}>{t("admin.schemes.manage")}</Button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">{t("admin.schemes.note")}</p>
      </Panel>
    </div>
  );
}
