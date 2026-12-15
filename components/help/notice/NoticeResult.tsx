"use client";
import Link from "next/link";
import { CalendarClock, ClipboardCheck, ListChecks, Languages, ShieldAlert } from "lucide-react";
import { useMemo } from "react";
import { Badge, Banner, Button, Card } from "@/components/ui";
import { SCHEMES } from "@/data/schemes.seed";
import { useT } from "@/lib/i18n/useT";
import { GLOSSARY } from "@/lib/notice-glossary";
import type { NoticeDeadline } from "@/lib/notice-parser";
import { ROUTES } from "@/lib/routes";
import { formatDate } from "@/lib/utils";
import type { NoticeInterpretation } from "@/services/help";
import { HighlightedText, type Mark } from "./HighlightedText";

const dateOnly = (d: Date) => d.toISOString().slice(0, 10);

function DeadlineRow({ d }: { d: NoticeDeadline }) {
  const { t, locale } = useT();
  const passed = d.iso !== null && d.iso < dateOnly(new Date());
  return (
    <li className="space-y-1 rounded-xl bg-[#faf7f2] p-3">
      <p className="flex flex-wrap items-center gap-2 font-semibold">
        <CalendarClock className="size-5 shrink-0 text-brand-strong" aria-hidden />
        {d.kind === "relative"
          ? (d.iso ? t("help.notice.relativeComputed", { n: d.days ?? 0, date: formatDate(d.iso, locale) }) : t("help.notice.relative", { n: d.days ?? 0 }))
          : d.iso ? formatDate(d.iso, locale) : <span lang="en">{d.matched}</span>}
        {d.uncertain && <Badge tone="info">{t("help.notice.checkOriginal")}</Badge>}
        {passed && <Badge tone="warn">{t("help.notice.mayHavePassed")}</Badge>}
      </p>
      <p className="text-sm text-muted">
        {d.kind === "relative" ? t("help.notice.relativeNote") : d.role === "deadline" ? t("help.notice.roleDeadline") : t("help.notice.roleOther")}
        {d.kind === "date" && d.iso === null && ` ${t("help.notice.unreadableDate")}`}
      </p>
    </li>
  );
}

export function NoticeResult({ text, result, extractionUncertain, schemeTitle, checklistSaved, onCreateChecklist }: {
  text: string; result: NoticeInterpretation; extractionUncertain: string[]; schemeTitle: (id: string) => string; checklistSaved: boolean; onCreateChecklist: () => void;
}) {
  const { t, tx, locale } = useT();
  const a = result.analysis;
  const marks: Mark[] = useMemo(() => [
    ...a.deadlines.filter((d) => d.kind === "date" && d.iso !== null && !d.uncertain).map((d): Mark => ({ text: d.matched, kind: "deadline" })),
    ...a.deadlines.filter((d) => d.kind === "relative").map((d): Mark => ({ text: d.matched, kind: "deadline" })),
    ...a.uncertainTexts.map((x): Mark => ({ text: x, kind: "uncertain" })),
    ...extractionUncertain.map((x): Mark => ({ text: x, kind: "uncertain" })),
  ], [a, extractionUncertain]);
  const terms = a.terms.map((x) => GLOSSARY.find((g) => g.id === x.id)).filter((g): g is NonNullable<typeof g> => !!g);
  const deadlines = a.deadlines.filter((d) => d.role === "deadline");
  const otherDates = a.deadlines.filter((d) => d.role !== "deadline" && d.kind === "date");

  return (
    <div className="space-y-5">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{t("help.notice.summaryTitle")}</h2>
          <Badge tone="demo">{t("demo.ai")}</Badge>
        </div>
        <ul className="list-disc space-y-1.5 pl-5">{result.summary.map((s, i) => <li key={i}>{s}</li>)}</ul>
        <p className="text-sm text-muted">{t("help.notice.summaryNote")}</p>
      </Card>

      {result.lowConfidence && <Banner tone="warn" title={t("help.notice.lowConfTitle")}>{t("help.notice.lowConfBody")}</Banner>}
      {a.flags.injection && <Banner tone="info" title={t("help.notice.injectionTitle")}>{t("help.notice.injectionBody")}</Banner>}
      {(a.flags.payment || a.flags.nonOfficialLinks > 0) && (
        <Banner tone="danger" title={t("help.notice.scamWarnTitle")} action={<Button href={ROUTES.helpScam} size="sm" variant="secondary" icon={<ShieldAlert className="size-4" aria-hidden />}>{t("help.notice.openScam")}</Button>}>
          {t("help.notice.scamWarnBody")}
        </Banner>
      )}

      <Card className="space-y-3">
        <h2 className="text-xl font-bold">{t("help.notice.originalTitle")}</h2>
        <p className="text-sm text-muted">{t("help.notice.legend")}</p>
        <HighlightedText text={text} marks={marks} />
      </Card>

      <Card className="space-y-3">
        <h2 className="flex items-center gap-2 text-xl font-bold"><CalendarClock className="size-6 text-brand" aria-hidden />{t("help.notice.deadlinesTitle")}</h2>
        {deadlines.length === 0 ? <p className="text-muted">{t("help.notice.noDeadlines")}</p> : <ul className="space-y-2">{deadlines.map((d, i) => <DeadlineRow key={i} d={d} />)}</ul>}
        {otherDates.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">{t("help.notice.otherDates")}</p>
            <ul className="space-y-2">{otherDates.map((d, i) => <DeadlineRow key={i} d={d} />)}</ul>
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="flex items-center gap-2 text-xl font-bold"><ListChecks className="size-6 text-brand" aria-hidden />{t("help.notice.actionsTitle")}</h2>
        {a.actions.length === 0 ? <p className="text-muted">{t("help.notice.noActions")}</p> : (
          <ol className="list-decimal space-y-2 pl-5">
            {a.actions.map((x) => (
              <li key={x.type}>
                <span className="font-semibold">{t(`help.notice.actionType.${x.type}`)}</span>
                {x.dueIso && <span className="text-sm text-muted"> · {t("help.notice.dueBy", { date: formatDate(x.dueIso, locale) })}</span>}
              </li>
            ))}
          </ol>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={a.actions.length === 0 || checklistSaved} icon={<ClipboardCheck className="size-5" aria-hidden />} onClick={onCreateChecklist}>
            {checklistSaved ? t("help.notice.checklistSaved") : t("help.notice.createChecklist")}
          </Button>
          <p className="text-sm text-muted">{t("help.notice.checklistNote")}</p>
        </div>
      </Card>

      {result.matches.length > 0 && (
        <Card tone="peach" className="space-y-3">
          <h2 className="text-xl font-bold">{t("help.notice.matchTitle")}</h2>
          <ul className="space-y-3">
            {result.matches.map((m) => (
              <li key={m.applicationId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3">
                <div className="min-w-0">
                  <p className="break-all font-semibold">{m.applicationId}</p>
                  <p className="text-sm text-muted">{m.via === "reference" ? t("help.notice.matchRef") : t("help.notice.matchScheme", { scheme: a.schemeIds[0] ? schemeTitle(a.schemeIds[0]) : "" })}</p>
                </div>
                <Button href={ROUTES.applicationCorrection(m.applicationId)} variant="secondary" size="sm">{t("help.notice.openCorrection")}</Button>
              </li>
            ))}
          </ul>
          <p className="text-sm">{t("help.notice.matchNote")}</p>
        </Card>
      )}

      {terms.length > 0 && (
        <Card className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-bold"><Languages className="size-6 text-brand" aria-hidden />{t("help.notice.termsTitle")}</h2>
          <dl className="space-y-3">
            {terms.map((g) => (
              <div key={g.id} className="rounded-xl bg-[#faf7f2] p-3">
                <dt className="font-semibold">{tx(g.term)}</dt>
                <dd className="mt-1 text-sm">{tx(g.meaning)}</dd>
                <dd className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
                  <span lang="en">EN: {g.term.en}</span><span lang="hi">हिं: {g.term.hi}</span><span lang="mr">मरा: {g.term.mr}</span>
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      )}

      {a.schemeIds.length > 0 && (
        <p className="text-sm text-muted">{t("help.notice.schemesFound", { names: a.schemeIds.map((id) => SCHEMES.find((s) => s.id === id)?.id ? schemeTitle(id) : id).join(", ") })} <Link href={ROUTES.schemes} className="font-semibold text-brand-strong underline">{t("help.notice.browseSchemes")}</Link></p>
      )}
      <Banner tone="info">{t("help.notice.disclaimer")}</Banner>
    </div>
  );
}
