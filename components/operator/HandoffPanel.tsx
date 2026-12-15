"use client";
import { ClipboardCheck } from "lucide-react";
import { Banner } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Form";
import { PanelShell } from "@/components/access/panels";
import { useT } from "@/lib/i18n/useT";
import { HANDOFF_ITEMS, endSession, finishHandoff, setHandoffItem, type HandoffItem } from "@/services/access";
import { useAccess } from "@/store/access";
import { useSession } from "@/store/session";
import { toast } from "@/store/ui";

/** Handoff: the operator confirms the citizen understands what was done and what only the citizen can do. Never "submitted". */
export function HandoffPanel({ grantId, subjectName, onFinish }: { grantId: string; subjectName: string; onFinish: () => void }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const done = useAccess((s) => s.checklist[grantId]) ?? [];
  const all = HANDOFF_ITEMS.every((i) => done.includes(i));

  const tick = (item: HandoffItem, on: boolean) => { if (user) setHandoffItem(user, grantId, item, on); };
  const finish = () => {
    if (!user || !all) return;
    finishHandoff(user, grantId);
    endSession(user, grantId);
    toast({ tone: "success", text: t("operator.handoff.finished") });
    onFinish();
  };

  return (
    <PanelShell title={t("operator.handoff.title")} hint={t("operator.handoff.hint", { name: subjectName })}>
      <Banner tone="info" title={t("operator.handoff.onlyCitizenTitle")}>
        <ul className="list-disc space-y-1 pl-5"><li>{t("operator.handoff.only1")}</li><li>{t("operator.handoff.only2")}</li><li>{t("operator.handoff.only3")}</li></ul>
      </Banner>
      <fieldset className="space-y-1">
        <legend className="mb-1 flex items-center gap-2 font-semibold"><ClipboardCheck className="size-5 text-forest" aria-hidden />{t("operator.handoff.checklist", { done: done.length, total: HANDOFF_ITEMS.length })}</legend>
        {HANDOFF_ITEMS.map((i) => (
          <div key={i} className="rounded-xl border border-line px-3">
            <Checkbox checked={done.includes(i)} onChange={(on) => tick(i, on)} label={t(`operator.handoff.item.${i}`, { name: subjectName })} />
          </div>
        ))}
      </fieldset>
      <Button disabled={!all} onClick={finish}>{t("operator.handoff.finish")}</Button>
      {!all && <p className="text-sm text-muted">{t("operator.handoff.finishHint")}</p>}
    </PanelShell>
  );
}
