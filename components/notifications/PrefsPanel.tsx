"use client";
import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { Banner, Button, Card, Checkbox, DemoTag, Input, SectionTitle } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import type { Channel } from "@/lib/types";
import { useNotifications } from "@/store/notifications";
import { useSession } from "@/store/session";
import { sendTestNotification } from "@/services/notifications";
import { NTF_CATEGORIES, useNtfCategories } from "./categories";

const CHANNELS: Channel[] = ["inapp", "sms", "whatsapp", "email"];

export function PrefsPanel() {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const prefs = useNotifications((s) => s.prefs);
  const { setChannel, setQuietHours, setFrequency } = useNotifications.getState();
  const cats = useNtfCategories((s) => s.enabled);
  const setCategory = useNtfCategories((s) => s.setCategory);
  const [busy, setBusy] = useState(false);

  const sendTest = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const n = await sendTestNotification(user.id);
      toast({ tone: n ? "success" : "warn", text: t(n ? "dashboard.ntf.testSent" : "dashboard.ntf.testBlocked") });
    } finally { setBusy(false); }
  };

  return (
    <Card id="ntf-prefs" tone="peach" className="space-y-6" aria-label={t("dashboard.ntf.prefs.title")}>
      <SectionTitle as="h2" className="mb-0">{t("dashboard.ntf.prefs.title")}</SectionTitle>

      <fieldset className="space-y-1">
        <legend className="mb-1 text-base font-semibold">{t("dashboard.ntf.prefs.channels")}</legend>
        {CHANNELS.map((c) => (
          <div key={c} className="flex flex-wrap items-center gap-x-3">
            <Checkbox
              label={<span>{t(`dashboard.ntf.ch.${c}`)}{c !== "inapp" && <span className="ml-2 text-sm text-muted">({t("dashboard.ntf.st.simulated")})</span>}</span>}
              checked={prefs.channels[c]}
              onChange={(v) => setChannel(c, v)}
            />
          </div>
        ))}
        <p className="text-sm text-muted">{t("appflow.ntf.chHelp")}</p>
        {!prefs.channels.inapp && <Banner tone="warn">{t("dashboard.ntf.prefs.inappOff")}</Banner>}
      </fieldset>

      <fieldset className="space-y-1">
        <legend className="mb-1 text-base font-semibold">{t("appflow.ntf.cat.title")}</legend>
        {NTF_CATEGORIES.map((c) => (
          <Checkbox key={c} label={t(`appflow.ntf.cat.${c}`)} checked={cats[c]} onChange={(v) => setCategory(c, v)} />
        ))}
        <p className="text-sm text-muted">{t("appflow.ntf.cat.note")}</p>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-base font-semibold">{t("dashboard.ntf.prefs.quiet")}</legend>
        <Checkbox label={t("dashboard.ntf.prefs.quietOn")} checked={prefs.quietHours.enabled} onChange={(v) => setQuietHours({ enabled: v })} />
        <div className="flex flex-wrap items-end gap-4" role="group" aria-label={t("appflow.ntf.quietLabel")}>
          <label className="space-y-1 text-sm font-semibold">
            <span>{t("dashboard.ntf.prefs.from")}</span>
            <Input type="time" value={prefs.quietHours.from} disabled={!prefs.quietHours.enabled} onChange={(e) => e.target.value && setQuietHours({ from: e.target.value })} className="w-36" />
          </label>
          <label className="space-y-1 text-sm font-semibold">
            <span>{t("dashboard.ntf.prefs.to")}</span>
            <Input type="time" value={prefs.quietHours.to} disabled={!prefs.quietHours.enabled} onChange={(e) => e.target.value && setQuietHours({ to: e.target.value })} className="w-36" />
          </label>
        </div>
        <p className="text-sm text-muted">{t("dashboard.ntf.prefs.quietNote")}</p>
      </fieldset>

      <fieldset className="space-y-1">
        <legend className="mb-1 text-base font-semibold">{t("dashboard.ntf.prefs.frequency")}</legend>
        {(["instant", "daily"] as const).map((f) => (
          <label key={f} className="flex min-h-[var(--tap)] cursor-pointer items-center gap-3">
            <input type="radio" name="ntf-freq" className="size-5 accent-[var(--color-brand)]" checked={prefs.frequency === f} onChange={() => setFrequency(f)} />
            <span>{t(`dashboard.ntf.prefs.${f}`)}</span>
          </label>
        ))}
      </fieldset>

      <div className="space-y-2 border-t border-line pt-4">
        <p className="flex items-center gap-2 text-base font-semibold">{t("dashboard.ntf.demo.title")} <DemoTag /></p>
        <Button variant="secondary" loading={busy} onClick={() => void sendTest()} icon={<FlaskConical className="size-4" aria-hidden />}>{t("appflow.ntf.testBtn")}</Button>
      </div>
      <p className="text-sm text-muted">{t("dashboard.ntf.simNote")}</p>
    </Card>
  );
}
