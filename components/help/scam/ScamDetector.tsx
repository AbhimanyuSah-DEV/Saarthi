"use client";
import { useRef, useState } from "react";
import { ScanSearch, ShieldAlert } from "lucide-react";
import { Banner, Button, Card, Field, Select, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { ScamAnalysis, ScamChannel } from "@/lib/scam-heuristics";
import { analyzeScam, extractScamTextFromImage, MAX_TEXT } from "@/services/help";
import { logAudit } from "@/store/analytics";
import { useSession } from "@/store/session";
import { FileDrop } from "../FileDrop";
import { HelpToolShell } from "../HelpToolShell";
import { ScamResult } from "./ScamResult";

const CHANNELS: ScamChannel[] = ["unknown", "sms_name", "sms_number", "whatsapp", "email", "call", "other"];

export function ScamDetector() {
  const { t, locale } = useT();
  const userId = useSession((s) => s.user?.id);
  const [text, setText] = useState("");
  const [channel, setChannel] = useState<ScamChannel>("unknown");
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<ScamAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imageNote, setImageNote] = useState(false);
  const areaRef = useRef<HTMLDivElement>(null);
  const focusArea = () => areaRef.current?.querySelector("textarea")?.focus();
  const resultRef = useRef<HTMLDivElement>(null);

  const check = async () => {
    setError(null);
    setBusy(true);
    const r = await analyzeScam({ text, channel });
    setBusy(false);
    if (!r.ok) {
      setError(t(`help.err.${r.error}`));
      focusArea();
      return;
    }
    setResult(r.data);
    logAudit({ actorId: userId ?? "anonymous", action: "help.scam.checked", resourceId: null, meta: { level: r.data.level, signals: r.data.signals.length, language: locale } });
    requestAnimationFrame(() => resultRef.current?.focus());
  };

  const readImage = async (file: File) => {
    setError(null); setReading(true);
    const r = await extractScamTextFromImage(file);
    setReading(false);
    if (!r.ok) { setError(t(`help.err.${r.error}`)); return; }
    setText(r.data.text); setImageNote(true); setResult(null);
  };

  const clear = () => { setText(""); setResult(null); setError(null); setImageNote(false); focusArea(); };

  return (
    <HelpToolShell tool="scam" icon={<ShieldAlert className="size-7" aria-hidden />} title={t("help.scam.title")} intro={t("help.scam.intro")} aiLabel>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <Card className="h-fit space-y-5">
          <div ref={areaRef}>
          <Field label={t("help.scam.inputLabel")} help={t("help.scam.inputHelp", { max: MAX_TEXT })} error={error}>
            {({ id, describedBy, invalid }) => (
              <Textarea id={id} aria-describedby={describedBy} aria-invalid={invalid} value={text} maxLength={MAX_TEXT} rows={7}
                onChange={(e) => { setText(e.target.value); setImageNote(false); }} placeholder={t("help.scam.placeholder")} className="min-h-44" />
            )}
          </Field>
          </div>
          <div className="space-y-2 rounded-xl bg-[#faf7f2] p-4">
            <p className="font-semibold">{t("help.scam.screenshotTitle")}</p>
            <FileDrop accept="image/png,image/jpeg,image/webp" label={t("help.scam.screenshotBtn")} hint={t("help.scam.screenshotHint")} busy={reading} onFile={(f) => void readImage(f)} />
            <Banner tone="info">{t("help.scam.imageDemo")}</Banner>
          </div>
          <Field label={t("help.scam.channelLabel")} help={t("help.scam.channelHelp")} optionalText={t("state.optional")}>
            {({ id, describedBy }) => (
              <Select id={id} aria-describedby={describedBy} value={channel} onChange={(e) => setChannel(e.target.value as ScamChannel)}>
                {CHANNELS.map((c) => <option key={c} value={c}>{t(`help.scam.channel.${c}`)}</option>)}
              </Select>
            )}
          </Field>
          {imageNote && <Banner tone="warn" title={t("help.scam.sampleTitle")}>{t("help.scam.sampleBody")}</Banner>}
          <div className="flex flex-wrap gap-3">
            <Button size="lg" loading={busy} icon={<ScanSearch className="size-5" aria-hidden />} onClick={() => void check()}>{t("help.scam.check")}</Button>
            {(text || result) && <Button variant="ghost" onClick={clear}>{t("act.clear")}</Button>}
          </div>
          <p className="text-sm text-muted">{t("help.scam.privacy")}</p>
        </Card>
        <div ref={resultRef} tabIndex={-1} className="min-w-0 outline-none" aria-live="polite">
          {result ? <ScamResult analysis={result} /> : <ScamIdle />}
        </div>
      </div>
    </HelpToolShell>
  );
}

function ScamIdle() {
  const { t } = useT();
  const tips = ["tip1", "tip2", "tip3", "tip4"];
  return (
    <Card tone="pale" className="space-y-3">
      <h2 className="text-xl font-bold">{t("help.scam.tipsTitle")}</h2>
      <ul className="list-disc space-y-2 pl-5">{tips.map((k) => <li key={k}>{t(`help.scam.${k}`)}</li>)}</ul>
      <p className="text-sm text-muted">{t("help.scam.never")}</p>
    </Card>
  );
}
