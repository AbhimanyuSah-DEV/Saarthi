"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, Bot, Building2, CheckCircle2, Clock, FileText, Globe,
  Info, MapPin, PencilLine, Users,
} from "lucide-react";
import { Badge, Banner, Button, Card, EmptyState, RadioCards, SectionTitle, Spinner } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { SCHEMES } from "@/data/schemes.seed";
import { evaluateScheme, isRecommendable } from "@/lib/eligibility/engine";
import { getSchemeProcessInfo } from "@/lib/scheme-process";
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
  const processInfo = chosen ? getSchemeProcessInfo(chosen.s) : null;
  const isSelf = profile.relationship === "self";

  const selectScheme = (id: string) => {
    setScheme(id);
    setBlocked(null);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      requestAnimationFrame(() => document.getElementById("apply-choice")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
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

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(360px,0.95fr)]">
        <fieldset className="space-y-3" disabled={busy}>
          <legend className="sr-only">{t("applications.apply.choose")}</legend>
          <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {rows.map(({ s, r }) => {
              const g = previewStart(apps, profile.id, s.id);
              const sel = scheme === s.id;
              return (
                <li key={s.id}>
                  <label className={cn("flex h-full cursor-pointer flex-col gap-2 rounded-panel border-2 bg-white p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-info", sel ? "border-brand bg-peach shadow-card" : "border-line hover:border-[#d9c7b8]")}>
                    <input type="radio" name="scheme" className="sr-only" checked={sel} onChange={() => selectScheme(s.id)} />
                    <span className="font-bold">{tx(s.title)}</span>
                    <span className="text-sm text-muted">{tx(s.department)}</span>
                    <span className="mt-auto flex flex-wrap gap-1.5 pt-1">
                      <Badge tone={MATCH_TONE[r.overall]}>{t(MATCH_KEY[r.overall])}</Badge>
                      {g.kind === "resume" && <Badge tone="brand">{t("applications.apply.hasDraft")}</Badge>}
                      {g.kind === "block" && <Badge tone="neutral">{t("applications.apply.alreadyApplied")}</Badge>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>

        <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1">
          {chosen && processInfo ? (
            <Card id="apply-choice" className="scroll-mt-24 space-y-4 border-brand/40 shadow-card">
              <div className="space-y-1 border-b border-line pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={MATCH_TONE[chosen.r.overall]}>{t(MATCH_KEY[chosen.r.overall])}</Badge>
                  <Badge tone="neutral">{t(`cat.${chosen.s.category}`)}</Badge>
                </div>
                <h2 className="pt-1 text-xl font-bold text-forest">{tx(chosen.s.title)}</h2>
                <p className="text-sm text-muted">{tx(chosen.s.department)}</p>
                <p className="pt-1 text-sm text-ink/90">{tx(chosen.s.summary)}</p>
              </div>

              {/* Offline centre visit indicator */}
              <div className={cn(
                "space-y-2 rounded-xl border p-3.5",
                processInfo.requirement === "online_only" ? "border-forest/25 bg-pale/60" :
                processInfo.requirement === "optional_centre" ? "border-info/25 bg-info-soft/50" :
                "border-warn/30 bg-warn-soft/50",
              )}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-muted">{t("applications.apply.visitLabel")}</span>
                  <Badge
                    tone={processInfo.requirement === "online_only" ? "success" : processInfo.requirement === "optional_centre" ? "info" : "warn"}
                    icon={processInfo.requirement === "online_only" ? <Globe className="size-3.5" aria-hidden /> : <Building2 className="size-3.5" aria-hidden />}
                  >
                    {t(`applications.apply.visit.${processInfo.requirement}`)}
                  </Badge>
                </div>
                <p className="text-sm text-ink/90">{tx(processInfo.note)}</p>
                {processInfo.requirement !== "online_only" && (
                  <Link href={ROUTES.helpAssistance} className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-strong hover:underline">
                    <MapPin className="size-3.5" aria-hidden />
                    {t("applications.apply.findCentre")} ({tx(processInfo.centreName)})
                    <ArrowRight className="size-3" aria-hidden />
                  </Link>
                )}
              </div>

              {/* Key scheme details */}
              <div className="space-y-2.5 rounded-xl border border-line bg-canvas p-3.5 text-sm">
                <p className="font-bold text-forest">{t("applications.apply.detailsTitle")}</p>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-forest" aria-hidden />
                  <div>
                    <span className="font-semibold">{t("applications.apply.benefitLabel")}: </span>
                    <span className="text-ink/90">{tx(chosen.s.benefit.description)}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                  <div>
                    <span className="font-semibold">{t("applications.apply.processingLabel")}: </span>
                    <span className="text-ink/90">
                      {chosen.s.processingDays
                        ? t("applications.apply.processingDays", { n: chosen.s.processingDays })
                        : t("applications.apply.processingVaries")}
                    </span>
                  </div>
                </div>
                {chosen.s.documents.length > 0 && (
                  <div className="flex items-start gap-2">
                    <FileText className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold">{t("applications.apply.docsLabel")}:</span>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {chosen.s.documents.slice(0, 5).map((d) => (
                          <span key={d.id} className="rounded-md border border-line bg-white px-2 py-0.5 text-xs font-medium text-ink">
                            {tx(DOC_CATALOG[d.docType].label)}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                <Link href={ROUTES.scheme(chosen.s.id)} className="inline-flex items-center gap-1 pt-0.5 text-xs font-semibold text-brand-strong hover:underline">
                  {t("applications.apply.fullDetails")}
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>

              {/* Application process steps */}
              {chosen.s.howToApply.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-forest">{t("applications.apply.processTitle")}</h3>
                  <ol className="space-y-2 text-sm">
                    {chosen.s.howToApply.map((step, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-peach text-xs font-bold text-brand-strong">{i + 1}</span>
                        <span className="pt-0.5 text-ink/90">{tx(step)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Mode selection & Start button */}
              <div className="space-y-3 border-t border-line pt-3">
                {chosen.r.overall === "DOES_NOT_MATCH" && <Banner tone="warn">{t("applications.apply.noMatchNote")}</Banner>}
                <RadioCards name="apply-mode" legend={t("applications.apply.howTitle", { scheme: tx(chosen.s.title) })} columns={2} value={mode} onChange={setMode}
                  options={[
                    { value: "manual", label: t("applications.mode.manual"), hint: t("applications.mode.manualHint"), icon: <PencilLine className="size-6" aria-hidden /> },
                    { value: "ai", label: t("applications.mode.ai"), hint: t("applications.mode.aiHint"), icon: <Bot className="size-6" aria-hidden /> },
                  ]} />
                {guard?.kind === "resume" && <p className="text-sm">{t("applications.apply.resumeNote")}</p>}
                <Button size="lg" full onClick={() => void start(chosen.s.id, mode)} loading={busy} disabled={busy || guard?.kind === "block"}>
                  {guard?.kind === "resume" ? t("applications.apply.resume") : t("applications.apply.start")}
                </Button>
                {guard?.kind === "block" && <p className="text-sm text-muted">{t(`applications.apply.block.${guard.reason}`)}</p>}
              </div>
            </Card>
          ) : (
            <Card className="hidden space-y-2 border-dashed bg-canvas/80 text-center lg:block">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-peach text-brand-strong">
                <Info className="size-6" aria-hidden />
              </span>
              <h2 className="text-base font-bold text-forest">{t("applications.apply.pickPromptTitle")}</h2>
              <p className="text-sm text-muted">{t("applications.apply.pickPromptBody")}</p>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
