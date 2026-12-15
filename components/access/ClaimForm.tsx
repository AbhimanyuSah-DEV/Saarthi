"use client";
import { useId, useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Form";
import { useT } from "@/lib/i18n/useT";
import { claimInvite } from "@/services/access";
import { useSession } from "@/store/session";
import type { AccessGrant } from "@/lib/types";

/** Redeem a single-use invitation code (citizen family member, or operator with a reference code). */
export function ClaimForm({ onClaimed, title, hint }: { onClaimed: (g: AccessGrant) => void; title: string; hint: string }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const id = useId();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || busy) return;
    setBusy(true); setError(null);
    try {
      const res = await claimInvite(user, code);
      if (res.ok) { setCode(""); onClaimed(res.grant); } else setError(res.reason);
    } catch {
      setError("failed");
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate aria-labelledby={`${id}-t`}>
      <h2 id={`${id}-t`} className="flex items-center gap-2 text-lg font-bold"><KeyRound className="size-5 text-brand-strong" aria-hidden />{title}</h2>
      <p className="text-sm text-muted">{hint}</p>
      <Field label={t("access.claim.label")} help={t("access.claim.help")} error={error ? t(`access.claim.err.${error}`) : undefined}>
        {(p) => (
          <Input id={p.id} aria-describedby={p.describedBy} aria-invalid={p.invalid || undefined} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SAR-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={14} inputMode="text" className="font-mono tracking-wider" />
        )}
      </Field>
      <Button type="submit" loading={busy} disabled={code.trim().length < 8}>{t("access.claim.submit")}</Button>
    </form>
  );
}
