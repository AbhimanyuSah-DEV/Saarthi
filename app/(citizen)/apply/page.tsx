"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, PencilLine, Users, TriangleAlert } from "lucide-react";
import { Badge, Banner, Button, Card, EmptyState, RadioCards, SectionTitle, Spinner } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { SCHEMES } from "@/data/schemes.seed";
import { evaluateScheme, isRecommendable } from "@/lib/eligibility/engine";
import { cn } from "@/lib/utils";
import { useApplications } from "@/store/applications";
import { useActiveProfile } from "@/store/profile";
import { registerApplicationHelp } from "@/components/applications/help";
import { previewStart, startApplication, type StartResult } from "@/services/applications";
import type { OverallResult } from "@/lib/types";

const ORDER: Record<OverallResult, number> = { APPEARS_TO_MATCH: 0, NEEDS_INFO: 1, DOES_NOT_MATCH: 2 };
const MATCH_KEY: Record<OverallResult, string> = { APPEARS_TO_MATCH: "match.appears", NEEDS_INFO: "match.needsInfo", DOES_NOT_MATCH: "match.doesNot" };
const MATCH_TONE: Record<OverallResult, "success" | "info" | "neutral"> = { APPEARS_TO_MATCH: "success", NEEDS_INFO: "info", DOES_NOT_MATCH: "neutral" };

export default function ApplyPage() {
  const { t, tx } = useT();
  const router = useRouter();
  const profile = useActiveProfile();
  const apps = useApplications((s) => s.apps);
  const [scheme, setScheme] = useState<string | null>(null);
  const [mode, setMode] = useState<"manual" | "ai">("manual");
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState<Extract<StartResult, { ok: false }> | null>(null);
  const preselected = useRef(false);
  const [linkState, setLinkState] = useState<"none" | "ok" | "unknown">("none");

  useEffect(() => { registerApplicationHelp(); }, []);

  const rows = useMemo(() => {
    const answers = profile?.answers ?? {};
    const now = new Date();
    return SCHEMES.filter((s) => isRecommendable(s, now))
      .map((s) => ({ s, r: evaluateScheme(s, answers, now) }))
      .sort((a, b) => ORDER[a.r.overall] - ORDER[b.r.overall]);
  }, [profile]);

  const start = useCallback(async (schemeId: string, m: "manual" | "ai") => {
    if (!profile) return;
    setBusy(true); setBlocked(null);
    const res = await startApplication(schemeId, profile.id, m);
    if (res.ok) router.push(ROUTES.applicationEdit(res.app.id));
    else { setBlocked(res); setBusy(false); }
  }, [profile, router]);

  // ?scheme=<id> (e.g. from the family page) PRE-SELECTS the scheme; the citizen still chooses the mode and presses Start.
  useEffect(() => {
    if (preselected.current || !profile) return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get("scheme");
    if (!q) return;
    preselected.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot read of the URL after mount
    if (!rows.some((x) => x.s.id === q)) { setLinkState("unknown"); return; }
    setScheme(q);
    setMode(params.get("mode") === "ai" ? "ai" : "manual");
    setLinkState("ok");
    requestAnimationFrame(() => document.getElementById("apply-choice")?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }, [profile, rows]);

  if (!profile) {
    return <EmptyState title={t("applications.apply.noProfile")} body={t("applications.apply.noProfileBody")} action={<Button href={ROUTES.onboarding}>{t("applications.apply.goOnboarding")}</Button>} />;
  }

  const guard = scheme ? previewStart(apps, profile.id, scheme) : null;
  const chosen = rows.find((x) => x.s.id === scheme);
  const isSelf = profile.relationship === "self";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SectionTitle as="h1">{t("applications.apply.title")}</SectionTitle>
      <p className="-mt-2 text-muted">{t("applications.apply.intro")}</p>
      <Banner tone="info" title={t("applications.apply.forWhom", { name: profile.displayName })} action={<Button size="sm" variant="secondary" href={ROUTES.family} icon={<Users className="size-4" aria-hidden />}>{t("applications.apply.switch")}</Button>}>
        {isSelf ? t("applications.apply.self") : t("applications.apply.family")}
      </Banner>

      {linkState === "ok" && <Banner tone="info">{t("applications.apply.fromLink")}</Banner>}
      {linkState === "unknown" && <Banner tone="warn">{t("applications.apply.unknownScheme")}</Banner>}
      {busy && !blocked && <div className="flex items-center gap-2 text-muted" role="status"><Spinner />{t("applications.apply.starting")}</div>}
      {blocked && (
        <Banner tone="warn" title={t("applications.apply.blockedTitle")} action={blocked.existing ? <Button size="sm" variant="secondary" href={ROUTES.application(blocked.existing.id)}>{t("applications.apply.openExisting")}</Button> : undefined}>
          {t(`applications.apply.block.${blocked.reason}`)}
        </Banner>
      )}

      <fieldset className="space-y-3" disabled={busy}>
        <legend className="sr-only">{t("applications.apply.choose")}</legend>
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map(({ s, r }) => {
            const g = previewStart(apps, profile.id, s.id);
            const sel = scheme === s.id;
            return (
              <li key={s.id}>
                <label className={cn("flex h-full cursor-pointer flex-col gap-2 rounded-panel border-2 bg-white p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-info", sel ? "border-brand bg-peach" : "border-line hover:border-[#d9c7b8]")}>
                  <input type="radio" name="scheme" className="sr-only" checked={sel} onChange={() => { setScheme(s.id); setBlocked(null); }} />
                  <span className="font-bold">{tx(s.title)}</span>
                  <span className="text-sm text-muted">{tx(s.department)}</span>
                  <span className="mt-auto flex flex-wrap gap-1.5">
                    <Badge tone={MATCH_TONE[r.overall]}>{t(MATCH_KEY[r.overall])}</Badge>
                    {!s.verified && <Badge tone="warn" icon={<TriangleAlert className="size-3.5" aria-hidden />}>{t("applications.apply.unverified")}</Badge>}
                    {g.kind === "resume" && <Badge tone="brand">{t("applications.apply.hasDraft")}</Badge>}
                    {g.kind === "block" && <Badge tone="neutral">{t("applications.apply.alreadyApplied")}</Badge>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {chosen && (
        <Card id="apply-choice" tone="peach" className="scroll-mt-24 space-y-4">
          <h2 className="text-lg font-bold text-forest">{t("applications.apply.howTitle", { scheme: tx(chosen.s.title) })}</h2>
          {!chosen.s.verified && <p className="text-sm">{t("demo.unverified")}</p>}
          {chosen.r.overall === "DOES_NOT_MATCH" && <Banner tone="warn">{t("applications.apply.noMatchNote")}</Banner>}
          <RadioCards name="apply-mode" legend={t("applications.apply.howTitle", { scheme: tx(chosen.s.title) })} columns={2} value={mode} onChange={setMode}
            options={[
              { value: "manual", label: t("applications.mode.manual"), hint: t("applications.mode.manualHint"), icon: <PencilLine className="size-6" aria-hidden /> },
              { value: "ai", label: t("applications.mode.ai"), hint: t("applications.mode.aiHint"), icon: <Bot className="size-6" aria-hidden /> },
            ]} />
          {guard?.kind === "resume" && <p className="text-sm">{t("applications.apply.resumeNote")}</p>}
          <Button size="lg" onClick={() => void start(chosen.s.id, mode)} loading={busy} disabled={busy || guard?.kind === "block"}>
            {guard?.kind === "resume" ? t("applications.apply.resume") : t("applications.apply.start")}
          </Button>
          {guard?.kind === "block" && <p className="text-sm text-muted">{t(`applications.apply.block.${guard.reason}`)}</p>}
        </Card>
      )}
    </div>
  );
}
