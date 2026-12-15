"use client";
import { useMemo, useState } from "react";
import { Plus, ShieldCheck } from "lucide-react";
import { Banner, DemoTag, EmptyState } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { useT } from "@/lib/i18n/useT";
import { useAccess, useCrossTabAccessSync } from "@/store/access";
import { useSession } from "@/store/session";
import { toast } from "@/store/ui";
import { ClaimForm } from "./ClaimForm";
import { CreateGrantForm } from "./CreateGrantForm";
import { GrantCard } from "./GrantCard";
import { useNow } from "./shared";

type Tab = "mine" | "with";

/** Citizen "Who can help me" page: grants I gave, grants I received, create + accept flows. */
export function AccessHub() {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const grants = useAccess((s) => s.grants);
  const now = useNow();
  useCrossTabAccessSync();
  const [tab, setTab] = useState<Tab>("mine");
  const [creating, setCreating] = useState(false);

  const mine = useMemo(() => grants.filter((g) => g.grantorId === user?.id), [grants, user?.id]);
  const received = useMemo(() => grants.filter((g) => g.granteeKind === "family" && g.granteeId === user?.id), [grants, user?.id]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold md:text-3xl">{t("access.title")}<DemoTag>DEMO</DemoTag></h1>
        <p className="mt-1 max-w-3xl text-muted">{t("access.subtitle")}</p>
      </header>
      <Banner tone="info" title={t("access.explain.title")}>{t("access.explain.body")}</Banner>

      <Tabs label={t("access.title")} value={tab} onChange={(id) => setTab(id as Tab)} tabs={[
        { id: "mine", label: t("access.tab.mine"), count: mine.length },
        { id: "with", label: t("access.tab.with"), count: received.length },
      ]} />

      {tab === "mine" && (
        <section aria-label={t("access.tab.mine")} className="space-y-4">
          {creating ? (
            <Card className="p-4 md:p-6">
              <h2 className="mb-4 text-xl font-bold">{t("access.create.title")}</h2>
              <CreateGrantForm onDone={() => setCreating(false)} onCancel={() => setCreating(false)} />
            </Card>
          ) : (
            <Button icon={<Plus className="size-5" aria-hidden />} onClick={() => setCreating(true)}>{t("access.create.open")}</Button>
          )}
          {mine.length === 0 && !creating && (
            <EmptyState icon={<ShieldCheck className="size-6" aria-hidden />} title={t("access.mine.emptyTitle")} body={t("access.mine.emptyBody")} />
          )}
          <div className="space-y-3">{mine.map((g) => <GrantCard key={g.id} grant={g} now={now} side="mine" />)}</div>
        </section>
      )}

      {tab === "with" && (
        <section aria-label={t("access.tab.with")} className="space-y-4">
          <Card className="p-4 md:p-6">
            <ClaimForm title={t("access.claim.title")} hint={t("access.claim.hint")}
              onClaimed={() => toast({ tone: "success", text: t("access.claim.success") })} />
          </Card>
          {received.length === 0
            ? <EmptyState title={t("access.with.emptyTitle")} body={t("access.with.emptyBody")} />
            : <div className="space-y-3">{received.map((g) => <GrantCard key={g.id} grant={g} now={now} side="with" />)}</div>}
        </section>
      )}
    </div>
  );
}
