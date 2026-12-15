"use client";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Bot, Copy, ExternalLink, Printer, RefreshCw, Send } from "lucide-react";
import { Banner, Button, Card, DemoTag, EmptyState, Field, PageSkeleton, Select, Textarea } from "@/components/ui";
import { StatusBadge } from "@/components/applications/badges";
import { useApplicationCtx, useOnline } from "@/components/applications/hooks";
import { DelayCard } from "@/components/corrections/DelayCard";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { toast } from "@/store/ui";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import { gatherAudit } from "@/services/applications";
import { GRIEVANCE_PORTAL, diagnoseDelay, draftGrievance } from "@/services/tracking-core";
import { GRIEVANCE_CHANNELS, MAX_LETTER, sendGrievanceDemo, type GrievanceChannel, type GrievanceSendResult } from "@/services/grievance";

export default function GrievancePage() {
  const { id } = useParams<{ id: string }>();
  const { t, tx, locale } = useT();
  const online = useOnline();
  const hydrated = useHydrated();
  const easy = useSession((s) => s.uiMode) === "easy";
  const { app, scheme } = useApplicationCtx(id);
  const [custom, setCustom] = useState<string | null>(null);
  const [channel, setChannel] = useState<GrievanceChannel>("portal");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<GrievanceSendResult | null>(null);

  const audit = useMemo(() => (app ? gatherAudit(app.id, locale)?.audit ?? null : null), [app, locale]);
  const draft = useMemo(() => (app && scheme ? draftGrievance({ app, scheme, locale, audit }) : ""), [app, scheme, locale, audit]);
  const diagnosis = useMemo(() => (app && scheme ? diagnoseDelay({ app, scheme, audit, locale }) : null), [app, scheme, locale, audit]);

  // The draft follows the chosen language until the citizen edits it.
  const text = custom ?? draft;
  const edited = custom !== null;

  if (!app || !scheme) {
    return hydrated ? (
      <div className="mx-auto max-w-3xl"><EmptyState title={t("appflow.notFound")} body={t("appflow.notFoundBody")} action={<Button href={ROUTES.applications}>{t("appflow.allApps")}</Button>} /></div>
    ) : <PageSkeleton />;
  }

  const appeal = app.status === "rejected";
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast({ tone: "success", text: t("appflow.grv.copied") }); }
    catch { toast({ tone: "warn", text: t("appflow.grv.copyFail") }); }
  };
  const send = async () => {
    setSending(true);
    try { setSent(await sendGrievanceDemo(id, channel, text)); } finally { setSending(false); }
  };
  const tooLong = text.length > MAX_LETTER;
  const empty = text.trim().length < 20;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="no-print space-y-5">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-forest md:text-3xl">{appeal ? t("appflow.grv.titleAppeal") : t("appflow.grv.title")}</h1>
            <StatusBadge status={app.status} />
            {app.isDemo && <DemoTag />}
          </div>
          <p className="text-muted">{tx(scheme.title)} · {app.id}</p>
          <p>{t("appflow.grv.subtitle")}</p>
        </header>

        {!online && <Banner tone="warn">{t("state.offline")}</Banner>}
        <Banner tone="info" title={<span className="flex items-center gap-2"><Bot className="size-4" aria-hidden />{t("demo.ai")}</span>}>{t("appflow.grv.aiLabel")}</Banner>

        {diagnosis && <DelayCard d={diagnosis} />}

        <Card className="space-y-4" aria-labelledby="grv-letter-h">
          <h2 id="grv-letter-h" className="text-lg font-bold text-forest">{t("appflow.grv.editLabel")}</h2>
          <Field label={<span className="sr-only">{t("appflow.grv.editLabel")}</span>} error={empty ? t("appflow.grv.emptyDraft") : tooLong ? `${text.length}/${MAX_LETTER}` : null}>
            {(c) => <Textarea id={c.id} aria-describedby={c.describedBy} aria-invalid={c.invalid || undefined} rows={easy ? 18 : 14} value={text} onChange={(e) => { setCustom(e.target.value); setSent(null); }} className="font-mono text-sm leading-relaxed" />}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void copy()} icon={<Copy className="size-4" aria-hidden />}>{t("appflow.grv.copy")}</Button>
            <Button variant="secondary" onClick={() => window.print()} icon={<Printer className="size-4" aria-hidden />}>{t("appflow.grv.print")}</Button>
            <Button variant="ghost" disabled={!edited} onClick={() => { setCustom(null); setSent(null); }} icon={<RefreshCw className="size-4" aria-hidden />}>{t("appflow.grv.regen")}</Button>
          </div>
        </Card>

        <Card tone="peach" className="space-y-3" aria-labelledby="grv-send-h">
          <h2 id="grv-send-h" className="flex flex-wrap items-center gap-2 text-lg font-bold text-forest">{t("appflow.grv.channelTitle")} <DemoTag /></h2>
          <p className="text-sm">{t("appflow.grv.channelHelp")}</p>
          <Field label={t("appflow.grv.channel")}>
            {(c) => (
              <Select id={c.id} value={channel} onChange={(e) => setChannel(e.target.value as GrievanceChannel)} className="max-w-md">
                {GRIEVANCE_CHANNELS.map((x) => <option key={x} value={x}>{t(`appflow.grv.ch.${x}`)}</option>)}
              </Select>
            )}
          </Field>
          <Button size={easy ? "lg" : "md"} loading={sending} disabled={empty || tooLong || !online} onClick={() => void send()} icon={<Send className="size-4" aria-hidden />}>
            {sending ? t("appflow.grv.sending") : t("appflow.grv.sendBtn")}
          </Button>
          {sent?.ok && <Banner tone="success" title={<span className="flex items-center gap-2">{t("appflow.grv.sentTitle")} <DemoTag /></span>}>{t("appflow.grv.sentBody", { ref: sent.ref })}</Banner>}
          {sent && !sent.ok && <Banner tone="danger">{sent.reason === "too_long" ? `${text.length}/${MAX_LETTER}` : t("appflow.grv.emptyDraft")}</Banner>}
          <p className="text-sm text-muted">{t("appflow.grv.notFiled")}</p>
          <Button variant="secondary" href={GRIEVANCE_PORTAL} target="_blank" iconRight={<ExternalLink className="size-4" aria-hidden />}>{t("appflow.grv.portalBtn")}</Button>
        </Card>
        <Button variant="ghost" href={ROUTES.application(id)}>{t("appflow.corr.backToApp")}</Button>
      </div>

      <div className="print-only">
        <p className="mb-4 text-sm font-semibold">{t("appflow.grv.printHeader")}</p>
        <pre className="whitespace-pre-wrap break-words font-sans text-base leading-relaxed">{text}</pre>
      </div>
    </div>
  );
}
