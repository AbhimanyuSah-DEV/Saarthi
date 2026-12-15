"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, ClipboardList, Search } from "lucide-react";
import { Badge, Banner, EmptyState, PageSkeleton } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Form";
import { Tabs } from "@/components/ui/Tabs";
import { Avatar } from "@/components/layout/Avatar";
import { EscalatedBadge, PageHeader, StatusBadge } from "./parts";
import { ApplicationDrawer } from "./ApplicationDrawer";
import { useQueue } from "./useQueue";
import { useT } from "@/lib/i18n/useT";
import { useHydrated } from "@/store/persist";
import { SCHEMES } from "@/data/schemes.seed";
import { tabOf, type QueueTab } from "@/services/officer";
import type { ApplicationStatus } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const PAGE_SIZE = 8;
type Sort = "newest" | "oldest" | "status";
const TABS: QueueTab[] = ["all", "verification", "incomplete", "escalated"];

export function OfficerWorkspace() {
  const { t, tx, locale } = useT();
  const hydrated = useHydrated();
  const params = useSearchParams();
  const queue = useQueue();
  const [tab, setTab] = useState<QueueTab>(() => (TABS.includes(params.get("tab") as QueueTab) ? (params.get("tab") as QueueTab) : "all"));
  const [q, setQ] = useState(params.get("q") ?? "");
  const [scheme, setScheme] = useState("");
  const [status, setStatus] = useState<ApplicationStatus | "">("");
  const [origin, setOrigin] = useState<"" | "demo" | "sandbox">("");
  const [sort, setSort] = useState<Sort>("newest");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(params.get("open"));

  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset pagination when filters change
  useEffect(() => setPage(1), [tab, q, scheme, status, origin, sort]);

  const counts = useMemo(() => Object.fromEntries(TABS.map((x) => [x, queue.filter((i) => tabOf(i, x)).length])) as Record<QueueTab, number>, [queue]);
  const statuses = useMemo(() => [...new Set(queue.map((i) => i.status))].sort(), [queue]);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = queue.filter((i) =>
      tabOf(i, tab) && (!scheme || i.schemeId === scheme) && (!status || i.status === status) && (!origin || i.origin === origin) &&
      (!needle || i.id.toLowerCase().includes(needle) || i.citizen.toLowerCase().includes(needle) || tx(SCHEMES.find((s) => s.id === i.schemeId)?.title).toLowerCase().includes(needle)));
    return [...list].sort((a, b) => (sort === "status" ? a.status.localeCompare(b.status) || b.submittedOn.localeCompare(a.submittedOn) : sort === "oldest" ? a.submittedOn.localeCompare(b.submittedOn) : b.submittedOn.localeCompare(a.submittedOn)));
  }, [queue, tab, q, scheme, status, origin, sort, tx]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const slice = filtered.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const open = queue.find((i) => i.id === openId) ?? null;

  if (!hydrated) return <PageSkeleton />;

  return (
    <div>
      <PageHeader title={t("admin.officer.title")} demo subtitle={t("admin.officer.subtitle")} />
      <Banner tone="info" className="mb-5" title={t("admin.officer.bannerTitle")}>{t("admin.officer.bannerBody")}</Banner>

      <div className="rounded-panel border border-line bg-white p-4 shadow-card md:p-5">
        <Tabs
          label={t("admin.queue.title")}
          value={tab}
          onChange={(v) => setTab(v as QueueTab)}
          tabs={TABS.map((x) => ({ id: x, label: t(`admin.tab.${x}`), count: counts[x] }))}
        />

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="relative sm:col-span-2 lg:col-span-2">
            <span className="sr-only">{t("admin.filter.search")}</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("admin.filter.search")} className="pl-10" />
          </label>
          <label><span className="sr-only">{t("admin.col.scheme")}</span>
            <Select value={scheme} onChange={(e) => setScheme(e.target.value)}>
              <option value="">{t("admin.filter.allSchemes")}</option>
              {SCHEMES.map((s) => <option key={s.id} value={s.id}>{tx(s.title)}</option>)}
            </Select>
          </label>
          <label><span className="sr-only">{t("admin.col.status")}</span>
            <Select value={status} onChange={(e) => setStatus(e.target.value as ApplicationStatus | "")}>
              <option value="">{t("admin.filter.allStatuses")}</option>
              {statuses.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
            </Select>
          </label>
          <label><span className="sr-only">{t("admin.filter.sort")}</span>
            <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="newest">{t("admin.sort.newest")}</option>
              <option value="oldest">{t("admin.sort.oldest")}</option>
              <option value="status">{t("admin.sort.status")}</option>
            </Select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">{t("admin.filter.origin")}:</span>
          {(["", "demo", "sandbox"] as const).map((o) => (
            <button key={o || "all"} type="button" aria-pressed={origin === o} onClick={() => setOrigin(o)} className={`min-h-9 rounded-full border px-3 font-semibold ${origin === o ? "border-brand bg-peach text-brand-strong" : "border-line text-muted hover:text-ink"}`}>
              {o === "" ? t("admin.filter.originAll") : t(`admin.origin.${o}`)}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {filtered.length === 0 ? (
            <EmptyState icon={<ClipboardList className="size-6" />} title={t("admin.queue.empty")} body={t("admin.queue.emptyBody")}
              action={<Button variant="soft" onClick={() => { setTab("all"); setQ(""); setScheme(""); setStatus(""); setOrigin(""); }}>{t("admin.filter.clear")}</Button>} />
          ) : (
            <>
              {/* table (md+) */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[44rem] text-left text-sm">
                  <caption className="sr-only">{t("admin.queue.title")}</caption>
                  <thead><tr className="border-b border-line text-xs text-muted">
                    <th scope="col" className="py-2 pr-3 font-semibold">{t("admin.col.id")}</th><th scope="col" className="py-2 pr-3 font-semibold">{t("admin.col.citizen")}</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">{t("admin.col.scheme")}</th><th scope="col" className="py-2 pr-3 font-semibold">{t("admin.col.submitted")}</th>
                    <th scope="col" className="py-2 pr-3 font-semibold">{t("admin.col.status")}</th><th scope="col" className="py-2 font-semibold"><span className="sr-only">{t("admin.col.actions")}</span></th>
                  </tr></thead>
                  <tbody>
                    {slice.map((r) => {
                      const s = SCHEMES.find((x) => x.id === r.schemeId);
                      return (
                        <tr key={r.id} className="border-b border-line/60 hover:bg-peach/30">
                          <td className="py-2.5 pr-3 font-mono text-xs">{r.id}{r.origin === "sandbox" && <Badge tone="demo" className="ml-1.5">{t("admin.origin.sandbox")}</Badge>}</td>
                          <td className="py-2.5 pr-3"><span className="flex items-center gap-2"><Avatar name={r.citizen} size={30} />{r.citizen}</span></td>
                          <td className="py-2.5 pr-3">{s ? tx(s.title) : r.schemeId}</td>
                          <td className="py-2.5 pr-3 tabular-nums">{formatDate(r.submittedOn, locale)}</td>
                          <td className="py-2.5 pr-3"><span className="flex flex-wrap items-center gap-1"><StatusBadge status={r.status} />{r.escalated && <EscalatedBadge />}</span></td>
                          <td className="py-2.5 text-right"><Button size="sm" variant="secondary" onClick={() => setOpenId(r.id)} aria-label={`${t("admin.inspect")} ${r.id}`}>{t("admin.inspect")}</Button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {/* cards (phones) */}
              <ul className="space-y-3 md:hidden">
                {slice.map((r) => {
                  const s = SCHEMES.find((x) => x.id === r.schemeId);
                  return (
                    <li key={r.id} className="rounded-xl border border-line p-3">
                      <div className="flex items-center gap-2"><Avatar name={r.citizen} size={32} /><div className="min-w-0 flex-1"><p className="font-semibold">{r.citizen}</p><p className="truncate font-mono text-[0.7rem] text-muted">{r.id}</p></div></div>
                      <p className="mt-2 text-sm">{s ? tx(s.title) : r.schemeId} · {formatDate(r.submittedOn, locale)}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5"><StatusBadge status={r.status} />{r.escalated && <EscalatedBadge />}{r.origin === "sandbox" && <Badge tone="demo">{t("admin.origin.sandbox")}</Badge>}</div>
                      <Button className="mt-3" size="sm" variant="secondary" full onClick={() => setOpenId(r.id)} aria-label={`${t("admin.inspect")} ${r.id}`}>{t("admin.inspect")}</Button>
                    </li>
                  );
                })}
              </ul>
              <nav aria-label={t("admin.page.nav")} className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <p aria-live="polite" className="text-muted">{t("admin.page.showing", { from: (cur - 1) * PAGE_SIZE + 1, to: Math.min(cur * PAGE_SIZE, filtered.length), total: filtered.length })}</p>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" disabled={cur <= 1} onClick={() => setPage(cur - 1)} icon={<ChevronLeft className="size-4" />} aria-label={t("admin.page.prev")}>{""}</Button>
                  <span className="min-w-20 text-center font-semibold tabular-nums">{t("admin.page.of", { n: cur, total: pages })}</span>
                  <Button size="sm" variant="secondary" disabled={cur >= pages} onClick={() => setPage(cur + 1)} icon={<ChevronRight className="size-4" />} aria-label={t("admin.page.next")}>{""}</Button>
                </div>
              </nav>
            </>
          )}
        </div>
      </div>
      <ApplicationDrawer item={open} onClose={() => setOpenId(null)} />
    </div>
  );
}
