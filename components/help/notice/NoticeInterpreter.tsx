"use client";
import { useMemo, useRef, useState } from "react";
import { FileSearch, Sparkles } from "lucide-react";
import { Banner, Button, Card, Field, Textarea } from "@/components/ui";
import { SCHEMES } from "@/data/schemes.seed";
import { useT } from "@/lib/i18n/useT";
import { interpretNotice, extractNoticeFromFile, type NoticeInterpretation } from "@/services/help";
import { logAudit, trackBarrier } from "@/store/analytics";
import { useApplications } from "@/store/applications";
import { useHelpChecklists } from "@/store/help-checklists";
import { useSession } from "@/store/session";
import { toast } from "@/store/ui";
import { FileDrop } from "../FileDrop";
import { HelpToolShell } from "../HelpToolShell";
import { ChecklistPanel } from "./ChecklistPanel";
import { NoticeResult } from "./NoticeResult";

const MAX = 12000;

export function NoticeInterpreter() {
  const { t, tx, locale } = useT();
  const user = useSession((s) => s.user);
  const apps = useApplications((s) => s.apps);
  const createChecklist = useHelpChecklists((s) => s.create);
  const [text, setText] = useState("");
  const [analysedText, setAnalysedText] = useState("");
  const [result, setResult] = useState<NoticeInterpretation | null>(null);
  const [uncertain, setUncertain] = useState<string[]>([]);
  const [lowConf, setLowConf] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const areaRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const mine = useMemo(() => apps.filter((a) => a.ownerId === user?.id).map((a) => ({ id: a.id, schemeId: a.schemeId, status: a.status })), [apps, user?.id]);
  const schemeTitle = (id: string) => tx(SCHEMES.find((s) => s.id === id)?.title) || id;

  const run = async () => {
    setError(null); setBusy(true); setSaved(false);
    const r = await interpretNotice({ text, locale, apps: mine, lowConfidence: lowConf });
    setBusy(false);
    if (!r.ok) { setError(t(`help.err.${r.error}`)); areaRef.current?.querySelector("textarea")?.focus(); return; }
    setResult(r.data); setAnalysedText(text);
    const o = r.data.analysis.outcome;
    if (o === "rejection" || o === "correction") trackBarrier({ stage: "correction", reason: "correction_reason", detail: `notice_${o}`, language: locale });
    requestAnimationFrame(() => resultRef.current?.focus());
  };

  const readFile = async (file: File) => {
    setError(null); setReading(true);
    const r = await extractNoticeFromFile(file);
    setReading(false);
    if (!r.ok) { setError(t(`help.err.${r.error}`)); return; }
    setText(r.data.text); setUncertain(r.data.uncertain); setLowConf(true); setResult(null); setSaved(false);
  };

  const makeChecklist = () => {
    if (!result || !user) return;
    const a = result.analysis;
    const ref = result.matches.find((m) => m.via === "reference");
    createChecklist({ ownerId: user.id, applicationId: ref?.applicationId ?? null, outcome: a.outcome, items: a.actions.map((x) => ({ type: x.type, dueIso: x.dueIso })) });
    logAudit({ actorId: user.id, action: "help.notice.checklist_created", resourceId: null, meta: { items: a.actions.length, outcome: a.outcome } });
    setSaved(true);
    toast({ tone: "success", text: t("help.notice.checklistToast") });
  };

  const clear = () => { setText(""); setResult(null); setUncertain([]); setLowConf(false); setError(null); setSaved(false); };

  return (
    <HelpToolShell tool="notice" icon={<FileSearch className="size-7" aria-hidden />} title={t("help.notice.title")} intro={t("help.notice.intro")} aiLabel>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <Card className="h-fit space-y-5">
          <div ref={areaRef}>
            <Field label={t("help.notice.inputLabel")} help={t("help.notice.inputHelp")} error={error}>
              {({ id, describedBy, invalid }) => (
                <Textarea id={id} aria-describedby={describedBy} aria-invalid={invalid} value={text} maxLength={MAX} rows={9} className="min-h-52"
                  onChange={(e) => { setText(e.target.value); if (lowConf) { setLowConf(false); setUncertain([]); } }} placeholder={t("help.notice.placeholder")} />
              )}
            </Field>
          </div>
          <div className="space-y-2 rounded-xl bg-[#faf7f2] p-4">
            <p className="font-semibold">{t("help.notice.uploadTitle")}</p>
            <FileDrop accept="image/png,image/jpeg,image/webp,application/pdf" label={t("help.notice.uploadBtn")} hint={t("help.notice.uploadHint")} busy={reading} onFile={(f) => void readFile(f)} />
            <Banner tone="info">{t("help.notice.uploadDemo")}</Banner>
          </div>
          {lowConf && <Banner tone="warn" title={t("help.notice.sampleTitle")}>{t("help.notice.sampleBody")}</Banner>}
          <div className="flex flex-wrap gap-3">
            <Button size="lg" loading={busy} icon={<Sparkles className="size-5" aria-hidden />} onClick={() => void run()}>{t("help.notice.explain")}</Button>
            {(text || result) && <Button variant="ghost" onClick={clear}>{t("act.clear")}</Button>}
          </div>
          <p className="text-sm text-muted">{t("help.notice.privacy")}</p>
        </Card>
        <div ref={resultRef} tabIndex={-1} className="min-w-0 outline-none" aria-live="polite">
          {result ? (
            <NoticeResult text={analysedText} result={result} extractionUncertain={uncertain} schemeTitle={schemeTitle} checklistSaved={saved} onCreateChecklist={makeChecklist} />
          ) : (
            <Card tone="pale" className="space-y-3">
              <h2 className="text-xl font-bold">{t("help.notice.idleTitle")}</h2>
              <ul className="list-disc space-y-2 pl-5">{["a", "b", "c", "d"].map((k) => <li key={k}>{t(`help.notice.idle.${k}`)}</li>)}</ul>
            </Card>
          )}
        </div>
      </div>
      <ChecklistPanel />
    </HelpToolShell>
  );
}
