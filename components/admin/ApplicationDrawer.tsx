"use client";
import { useMemo, useState } from "react";
import { AlertTriangle, BadgeCheck, CheckCircle2, CircleDashed, FileWarning, Lock, ShieldAlert, ThumbsDown, ThumbsUp, TriangleAlert } from "lucide-react";
import { Badge, Banner, DemoTag } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Textarea } from "@/components/ui/Form";
import { toast } from "@/store/ui";
import { Drawer } from "./Drawer";
import { EscalatedBadge, StatusBadge } from "./parts";
import { useT } from "@/lib/i18n/useT";
import { SCHEMES } from "@/data/schemes.seed";
import { DOC_CATALOG } from "@/data/documents.catalog";
import type { QueueItem, DocState } from "@/data/demo-queue";
import { CORRECTION_REASONS, allowedActions, performAction, type CorrectionReason, type OfficerAction } from "@/services/officer";
import { useAdminConfig } from "@/store/admin-config";
import { useApplications } from "@/store/applications";
import { useSession } from "@/store/session";
import { formatDate, formatDateTime } from "@/lib/utils";

const DOC_ICON: Record<DocState, { icon: typeof CheckCircle2; tone: "success" | "warn" | "danger" | "neutral" }> = {
  ok: { icon: CheckCircle2, tone: "success" }, pending: { icon: CircleDashed, tone: "neutral" }, missing: { icon: FileWarning, tone: "danger" }, mismatch: { icon: TriangleAlert, tone: "warn" },
};

export function ApplicationDrawer({ item, onClose }: { item: QueueItem | null; onClose: () => void }) {
  const { t, tx, locale } = useT();
  const officer = useSession((s) => s.user);
  const overrides = useAdminConfig((s) => s.officer);
  const realApp = useApplications((s) => (item ? s.apps.find((a) => a.id === item.id) : undefined));
  const [mode, setMode] = useState<null | "reject" | "correction">(null);
  const [reason, setReason] = useState("");
  const [reasons, setReasons] = useState<CorrectionReason[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const scheme = item ? SCHEMES.find((s) => s.id === item.schemeId) : undefined;
  const actions = item ? allowedActions(item.status) : [];

  const timeline = useMemo(() => {
    if (!item) return [];
    const base = realApp
      ? realApp.statusEvents.map((e) => ({ id: e.id, at: e.observedAt, text: e.rawStatus, status: e.normalizedStatus, demo: e.source === "demo" }))
      : [{ id: "submitted", at: item.submittedOn, text: t("admin.drawer.submittedEvent"), status: "submitted" as const, demo: true }];
    const extra = realApp ? [] : (overrides[item.id]?.events ?? []).map((e) => ({ id: e.id, at: e.at, text: t(`admin.event.${e.kind}`) + (e.note ? ` · ${e.note}` : ""), status: e.status, demo: true }));
    return [...base, ...extra].sort((a, b) => a.at.localeCompare(b.at));
  }, [item, realApp, overrides, t]);

  const reset = () => { setMode(null); setReason(""); setReasons([]); setNote(""); setError(null); };
  const close = () => { reset(); onClose(); };

  const run = async (input: Parameters<typeof performAction>[1]) => {
    if (!item || !officer) return;
    setBusy(true); setError(null);
    const res = await performAction(item, input, officer);
    setBusy(false);
    if (!res.ok) { setError(t(`admin.err.${res.error}`)); return; }
    toast({ tone: "success", text: t("admin.drawer.done", { status: t(`status.${res.status}`) }) });
    reset();
  };

  const labelFor: Record<OfficerAction, string> = {
    verify: t("admin.act.verify"), approve: t("admin.act.approve"), reject: t("admin.act.reject"), correction: t("admin.act.correction"), escalate: t("admin.act.escalate"),
  };

  return (
    <Drawer
      open={!!item}
      onClose={close}
      title={item && (
        <div>
          <p className="flex flex-wrap items-center gap-2 text-lg font-bold">{t("admin.drawer.title")} <DemoTag>DEMO</DemoTag></p>
          <p className="break-all font-mono text-xs text-muted">{item.id}</p>
        </div>
      )}
    >
      {item && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={item.status} />
            {item.escalated && <EscalatedBadge />}
            <Badge tone="demo">{item.origin === "demo" ? t("admin.origin.demo") : t("admin.origin.sandbox")}</Badge>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div><dt className="text-xs text-muted">{t("admin.col.citizen")}</dt><dd className="font-semibold">{item.citizen}</dd></div>
            <div><dt className="text-xs text-muted">{t("admin.col.scheme")}</dt><dd className="font-semibold">{scheme ? tx(scheme.title) : item.schemeId}</dd></div>
            <div><dt className="text-xs text-muted">{t("admin.col.submitted")}</dt><dd className="font-semibold">{formatDate(item.submittedOn, locale)}</dd></div>
            <div><dt className="text-xs text-muted">{t("admin.drawer.language")}</dt><dd className="font-semibold">{t(`lang.${item.language}`)}</dd></div>
          </dl>

          <section aria-labelledby="dr-docs">
            <h3 id="dr-docs" className="mb-2 font-bold">{t("admin.drawer.docs")}</h3>
            {item.docs.length === 0 ? <p className="text-sm text-muted">{t("admin.drawer.noDocs")}</p> : (
              <ul className="space-y-1.5">
                {item.docs.map((d, i) => {
                  const v = DOC_ICON[d.state];
                  const Icon = v.icon;
                  return (
                    <li key={`${d.docType}-${i}`} className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                      <span>{d.docType === "other" ? t("admin.drawer.attached") : tx(DOC_CATALOG[d.docType].label)}</span>
                      <Badge tone={v.tone} icon={<Icon className="size-3.5" aria-hidden />}>{t(`admin.docstate.${d.state}`)}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-2 text-xs text-muted">{t("demo.aiNotOfficial")}</p>
          </section>

          <section aria-labelledby="dr-time">
            <h3 id="dr-time" className="mb-2 font-bold">{t("admin.drawer.timeline")}</h3>
            <ol className="space-y-2 border-l-2 border-line pl-4">
              {timeline.map((e) => (
                <li key={e.id} className="relative text-sm">
                  <span className="absolute -left-[1.4rem] top-1.5 size-2.5 rounded-full bg-brand" aria-hidden />
                  <p className="font-medium">{e.text} {e.demo && <DemoTag className="ml-1">DEMO</DemoTag>}</p>
                  <p className="text-xs text-muted">{formatDateTime(e.at, locale)} · {t(`status.${e.status}`)}</p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="dr-act" className="rounded-panel border border-brand/30 bg-peach/40 p-4">
            <h3 id="dr-act" className="flex flex-wrap items-center gap-2 font-bold">{t("admin.drawer.actions")} <DemoTag>DEMO</DemoTag></h3>
            <p className="mt-1 text-sm text-muted">{t("admin.drawer.actionsNote")}</p>
            {actions.length === 0 ? (
              <Banner tone="info" className="mt-3">{t(item.status === "approved" || item.status === "rejected" ? "admin.drawer.noActionsDone" : "admin.drawer.noActionsDraft")}</Banner>
            ) : mode === null ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {actions.includes("verify") && <Button size="sm" variant="secondary" icon={<BadgeCheck className="size-4" />} loading={busy} onClick={() => void run({ action: "verify" })}>{labelFor.verify}</Button>}
                {actions.includes("correction") && <Button size="sm" variant="secondary" icon={<FileWarning className="size-4" />} onClick={() => setMode("correction")}>{labelFor.correction}</Button>}
                {actions.includes("approve") && <Button size="sm" variant="green" icon={<ThumbsUp className="size-4" />} loading={busy} onClick={() => void run({ action: "approve" })}>{labelFor.approve}</Button>}
                {actions.includes("reject") && <Button size="sm" variant="danger" icon={<ThumbsDown className="size-4" />} onClick={() => setMode("reject")}>{labelFor.reject}</Button>}
                {actions.includes("escalate") && !item.escalated && <Button size="sm" variant="ghost" icon={<AlertTriangle className="size-4" />} loading={busy} onClick={() => void run({ action: "escalate" })}>{labelFor.escalate}</Button>}
              </div>
            ) : mode === "reject" ? (
              <div className="mt-3 space-y-3">
                <Field label={t("admin.drawer.rejectReason")} required error={error}>{({ id, describedBy, invalid }) => <Textarea id={id} aria-describedby={describedBy} aria-invalid={invalid} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />}</Field>
                <div className="flex gap-2"><Button size="sm" variant="danger" loading={busy} onClick={() => void run({ action: "reject", reason })}>{labelFor.reject}</Button><Button size="sm" variant="ghost" onClick={reset}>{t("act.cancel")}</Button></div>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <fieldset>
                  <legend className="mb-1 text-sm font-semibold">{t("admin.drawer.correctionReasons")}</legend>
                  {CORRECTION_REASONS.map((r) => (
                    <Checkbox key={r} label={t(`admin.corr.${r}`)} checked={reasons.includes(r)} onChange={(v) => setReasons((cur) => (v ? [...cur, r] : cur.filter((x) => x !== r)))} />
                  ))}
                </fieldset>
                <Field label={t("admin.drawer.correctionNote")} optionalText={t("state.optional")} help={t("admin.drawer.correctionNoteHelp")}>{({ id, describedBy }) => <Textarea id={id} aria-describedby={describedBy} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />}</Field>
                {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
                <div className="flex gap-2"><Button size="sm" loading={busy} onClick={() => void run({ action: "correction", reasons, note })}>{labelFor.correction}</Button><Button size="sm" variant="ghost" onClick={reset}>{t("act.cancel")}</Button></div>
              </div>
            )}
            {item.origin === "sandbox" && actions.length > 0 && <p className="mt-3 text-xs text-muted">{t("admin.drawer.sandboxNotify")}</p>}
          </section>

          <section aria-labelledby="dr-real" className="rounded-panel border border-line bg-white p-4">
            <h3 id="dr-real" className="flex items-center gap-2 font-bold"><Lock className="size-4" aria-hidden />{t("admin.drawer.real")}</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" disabled icon={<ShieldAlert className="size-4" />} aria-describedby="real-why">{t("admin.drawer.realApprove")}</Button>
              <Button size="sm" variant="secondary" disabled icon={<Lock className="size-4" />} aria-describedby="real-why">{t("admin.drawer.realDisburse")}</Button>
            </div>
            <p id="real-why" className="mt-2 text-sm text-muted">{t("admin.drawer.realWhy")}</p>
          </section>
        </div>
      )}
    </Drawer>
  );
}
