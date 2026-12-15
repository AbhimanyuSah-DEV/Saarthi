"use client";
import { useState } from "react";
import { Wallet } from "lucide-react";
import { Badge, Button, Card, Field, Input, Select } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { formatDate, formatINR } from "@/lib/utils";
import type { Application, BenefitRecord } from "@/lib/types";
import { recordBenefit } from "@/services/tracking";

const KINDS: BenefitRecord["kind"][] = ["receipt", "instalment", "renewal", "reverification"];

/** After approval: the citizen records real receipts and upcoming dates. Receiving a benefit is separate from approval. */
export function BenefitRecords({ app }: { app: Application }) {
  const { t, locale } = useT();
  const [kind, setKind] = useState<BenefitRecord["kind"]>("receipt");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState(false);
  const sorted = [...app.benefitRecords].sort((a, b) => b.date.localeCompare(a.date));

  const add = () => {
    const amt = amount.trim() === "" ? null : Number(amount);
    const r = recordBenefit(app.id, { kind, amount: amt, date, source: "citizen", note: note.trim() || undefined });
    if (r.ok) { setAmount(""); setNote(""); setDate(""); setErr(false); toast({ tone: "success", text: t("applications.benefit.saved") }); } else setErr(true);
  };

  return (
    <Card className="no-print space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold text-forest"><Wallet className="size-5" aria-hidden />{t("applications.benefit.title")}</h2>
        <p className="text-sm text-muted">{t("applications.benefit.intro")}</p>
      </div>
      {sorted.length === 0 ? <p className="rounded-xl bg-pale p-3 text-sm">{t("applications.benefit.empty")}</p> : (
        <ul className="space-y-2">
          {sorted.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line p-3 text-sm">
              <Badge tone={r.kind === "receipt" ? "success" : "info"}>{t(`applications.benefit.kind.${r.kind}`)}</Badge>
              <span className="font-medium">{formatDate(r.date, locale)}</span>
              {r.amount !== null && <span>{formatINR(r.amount, locale)}</span>}
              <Badge tone="neutral">{t(r.source === "citizen" ? "source.citizen" : "source.official")}</Badge>
              {r.note && <span className="w-full break-words text-muted">{r.note}</span>}
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("applications.benefit.kindLabel")}>{({ id, describedBy, invalid }) => <Select id={id} aria-describedby={describedBy} aria-invalid={invalid} value={kind} onChange={(e) => setKind(e.target.value as BenefitRecord["kind"])}>
            {KINDS.map((k) => <option key={k} value={k}>{t(`applications.benefit.kind.${k}`)}</option>)}
          </Select>}</Field>
        <Field label={t("applications.benefit.date")} error={err ? t("applications.benefit.invalid") : undefined}>{({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} type="date" value={date} onChange={(e) => { setDate(e.target.value); setErr(false); }} />}</Field>
        <Field label={t("applications.benefit.amount")} optionalText={t("state.optional")}>{({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
        <Field label={t("applications.benefit.note")} optionalText={t("state.optional")}>{({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />}</Field>
      </div>
      <Button onClick={add} disabled={!date}>{t("applications.benefit.add")}</Button>
    </Card>
  );
}
