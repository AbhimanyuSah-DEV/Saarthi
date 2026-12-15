"use client";
import { useState } from "react";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { Banner, Button, Card, Checkbox } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { formatDateTime } from "@/lib/utils";
import type { Application, Scheme } from "@/lib/types";
import { approveWithConsent, purposeText, shortHash, validConsent } from "@/services/applications";

/**
 * Explicit approval for THE EXACT current snapshot. Any later change invalidates it automatically (store),
 * and this panel then asks again. No silent approval: the citizen must tick and press.
 */
export function ConsentPanel({ app, scheme, canApprove, editable }: { app: Application; scheme: Scheme; canApprove: boolean; editable: boolean }) {
  const { t, tx, locale } = useT();
  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const consent = validConsent(app);
  const cancelled = !consent && app.consents.some((c) => !c.valid && c.invalidatedReason);
  const purpose = purposeText(tx(scheme.title), locale);

  const approve = () => {
    if (busy || !ticked) return;
    setBusy(true); setError(null);
    const out = approveWithConsent(app.id, locale, purpose);
    if (out.ok) { toast({ tone: "info", text: t("applications.consent.done") }); setTicked(false); }
    else setError(t(`applications.consent.err.${out.reason}`));
    setBusy(false);
  };

  if (consent) {
    return (
      <Card tone="pale" className="space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-forest"><ShieldCheck className="size-5" aria-hidden />{t("applications.consent.recorded")}</h2>
        <p className="text-sm">{t("applications.consent.recordedBody", { when: formatDateTime(consent.timestamp, locale), hash: shortHash(consent.snapshotHash) })}</p>
        {editable && <p className="text-sm text-muted">{t("applications.consent.changeWarn")}</p>}
        {editable && <Button size="sm" variant="secondary" href={ROUTES.applicationEdit(app.id)}>{t("applications.consent.change")}</Button>}
      </Card>
    );
  }
  if (!editable) return null;
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-bold text-forest">{t("applications.consent.title")}</h2>
      {cancelled && <Banner tone="warn">{t("applications.consent.cancelled")}</Banner>}
      <p className="text-sm text-muted">{t("applications.consent.intro")}</p>
      <div className="rounded-xl bg-peach p-4 text-sm">{purpose}</div>
      {!canApprove && <Banner tone="warn" action={<Button size="sm" variant="secondary" href={ROUTES.applicationAudit(app.id)}>{t("applications.consent.openChecks")}</Button>}>{t("applications.consent.blocked")}</Banner>}
      <Checkbox checked={ticked} onChange={setTicked} disabled={!canApprove} label={t("applications.consent.tick")} />
      {error && <p role="alert" className="flex items-center gap-2 text-sm text-danger"><ShieldOff className="size-4" aria-hidden />{error}</p>}
      <Button size="lg" onClick={approve} disabled={!ticked || !canApprove || busy} loading={busy}>{t("applications.consent.approve")}</Button>
    </Card>
  );
}
