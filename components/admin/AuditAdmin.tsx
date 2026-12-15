"use client";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { EmptyState, PageSkeleton } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Form";
import { PageHeader, Panel } from "./parts";
import { useT } from "@/lib/i18n/useT";
import { useAnalytics } from "@/store/analytics";
import { useHydrated } from "@/store/persist";
import { formatDateTime } from "@/lib/utils";

const PAGE = 25;
const csv = (v: string) => { const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function AuditAdmin() {
  const { t, locale } = useT();
  const hydrated = useHydrated();
  const audit = useAnalytics((s) => s.audit);
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const actions = useMemo(() => [...new Set(audit.map((a) => a.action))].sort(), [audit]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return audit.filter((a) =>
      (!action || a.action === action) && (!from || a.timestamp.slice(0, 10) >= from) && (!to || a.timestamp.slice(0, 10) <= to) &&
      (!needle || a.actorId.toLowerCase().includes(needle) || (a.resourceId ?? "").toLowerCase().includes(needle) || a.action.toLowerCase().includes(needle)),
    ).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [audit, q, action, from, to]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const cur = Math.min(page, pages);
  const shown = rows.slice((cur - 1) * PAGE, cur * PAGE);
  const filtered = !!(q || action || from || to);
  const clear = () => { setQ(""); setAction(""); setFrom(""); setTo(""); setPage(1); };
  const upd = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  const exportCsv = () => {
    const body = ["time,actor,action,resource", ...rows.map((a) => [a.timestamp, a.actorId, a.action, a.resourceId ?? ""].map(csv).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" }));
    const el = document.createElement("a");
    el.href = url; el.download = "saarthi-audit-demo.csv";
    document.body.appendChild(el); el.click(); el.remove();
    URL.revokeObjectURL(url);
  };

  if (!hydrated) return <PageSkeleton />;
  return (
    <div>
      <PageHeader title={t("admin.audit.title")} subtitle={t("admin.audit.subtitle")} demo
        action={<Button variant="secondary" size="sm" icon={<Download className="size-4" />} onClick={exportCsv} disabled={!rows.length}>{t("admin.audit.export")}</Button>} />
      <Panel>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-sm"><span className="mb-1 block font-semibold">{t("admin.filter.search")}</span>
            <Input type="search" value={q} onChange={(e) => upd(setQ)(e.target.value)} placeholder={t("admin.audit.searchHint")} /></label>
          <label className="block text-sm"><span className="mb-1 block font-semibold">{t("admin.audit.action")}</span>
            <Select value={action} onChange={(e) => upd(setAction)(e.target.value)}><option value="">{t("admin.audit.allActions")}</option>{actions.map((a) => <option key={a} value={a}>{a}</option>)}</Select></label>
          <label className="block text-sm"><span className="mb-1 block font-semibold">{t("admin.audit.from")}</span>
            <Input type="date" value={from} max={to || undefined} onChange={(e) => upd(setFrom)(e.target.value)} /></label>
          <label className="block text-sm"><span className="mb-1 block font-semibold">{t("admin.audit.to")}</span>
            <Input type="date" value={to} min={from || undefined} onChange={(e) => upd(setTo)(e.target.value)} /></label>
        </div>
        {rows.length === 0 ? (
          <EmptyState title={t(filtered ? "admin.audit.noMatch" : "admin.audit.empty")} body={t(filtered ? "admin.audit.noMatchBody" : "admin.audit.emptyBody")} action={filtered ? <Button variant="secondary" onClick={clear}>{t("admin.filter.clear")}</Button> : <Button href="/admin/applications">{t("admin.quick.queue")}</Button>} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <caption className="sr-only">{t("admin.audit.title")}</caption>
                <thead><tr className="border-b border-line text-xs text-muted">
                  <th scope="col" className="py-2 pr-3 font-semibold">{t("admin.audit.time")}</th><th scope="col" className="py-2 pr-3 font-semibold">{t("admin.audit.actor")}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{t("admin.audit.action")}</th><th scope="col" className="py-2 font-semibold">{t("admin.audit.resource")}</th>
                </tr></thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.id} className="border-b border-line/60">
                      <td className="whitespace-nowrap py-2 pr-3">{formatDateTime(a.timestamp, locale)}</td>
                      <td className="py-2 pr-3 break-all">{a.actorId}</td>
                      <td className="py-2 pr-3"><code className="rounded bg-[#F1EFEA] px-1.5 py-0.5 text-xs">{a.action}</code></td>
                      <td className="py-2 break-all">{a.resourceId ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label={t("admin.page.nav")} className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{t("admin.page.showing", { from: (cur - 1) * PAGE + 1, to: Math.min(cur * PAGE, rows.length), total: rows.length })}</span>
              <span className="flex items-center gap-2">
                <Button size="sm" variant="secondary" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>{t("admin.page.prev")}</Button>
                <span>{t("admin.page.of", { n: cur, total: pages })}</span>
                <Button size="sm" variant="secondary" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>{t("admin.page.next")}</Button>
              </span>
            </nav>
          </>
        )}
      </Panel>
    </div>
  );
}
