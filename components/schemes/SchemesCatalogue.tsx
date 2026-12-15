"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mic, MicOff, Search, X, Sparkles, Lock } from "lucide-react";
import { Button, EmptyState, Select, Skeleton, Banner, SectionTitle } from "@/components/ui";
import { useVoiceInput } from "@/components/voice/useVoiceInput";
import { useT } from "@/lib/i18n/useT";
import { registerPageHelp } from "@/lib/ai/page-help";
import { ROUTES } from "@/lib/routes";
import type { Jurisdiction, OverallResult, Scheme, SchemeCategory } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSession } from "@/store/session";
import {
  NEED_IDS, SCHEME_CATEGORIES, chipLabel, chipsToQuery, listSchemes, parseNlQuery, searchSchemes, type NeedId,
} from "@/services/schemes";
import { SchemeCard } from "./SchemeCard";
import { CompareTray } from "./CompareTray";
import { MATCH_ORDER } from "./helpers";
import { useMatches } from "./useMatches";
import { SCHEMES_PAGE_HELP } from "./pageHelp";

const MATCH_VALUES: OverallResult[] = ["APPEARS_TO_MATCH", "NEEDS_INFO", "DOES_NOT_MATCH"];
const MATCH_PARAM: Record<string, OverallResult> = { appears: "APPEARS_TO_MATCH", needsInfo: "NEEDS_INFO", doesNot: "DOES_NOT_MATCH" };
const MATCH_PARAM_REV: Record<OverallResult, string> = { APPEARS_TO_MATCH: "appears", NEEDS_INFO: "needsInfo", DOES_NOT_MATCH: "doesNot" };
const MATCH_LABEL: Record<OverallResult, string> = { APPEARS_TO_MATCH: "match.appears", NEEDS_INFO: "match.needsInfo", DOES_NOT_MATCH: "match.doesNot" };

export function SchemesCatalogue() {
  const { t, locale } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const easy = useSession((s) => s.uiMode) === "easy";
  const { hasProfile, results, hydrated, isDependent, profile } = useMatches();

  const qParam = params.get("q") ?? "";
  const cat = (SCHEME_CATEGORIES as string[]).includes(params.get("cat") ?? "") ? (params.get("cat") as SchemeCategory) : "";
  const jur = ["central", "maharashtra"].includes(params.get("jur") ?? "") ? (params.get("jur") as Jurisdiction) : "";
  const need = (NEED_IDS as string[]).includes(params.get("need") ?? "") ? (params.get("need") as NeedId) : "";
  const match = hasProfile ? MATCH_PARAM[params.get("match") ?? ""] ?? null : null;

  const [schemes, setSchemes] = useState<Scheme[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [draft, setDraft] = useState(qParam);
  const [dismissed, setDismissed] = useState<{ q: string; keys: string[] }>({ q: qParam, keys: [] });
  const voice = useVoiceInput(locale);
  const wasListening = useRef(false);

  useEffect(() => { registerPageHelp({ routePrefix: ROUTES.schemes, suggestions: SCHEMES_PAGE_HELP }); }, []);
  const load = useCallback(() => {
    listSchemes().then(setSchemes).catch(() => setLoadError(true));
  }, []);
  useEffect(() => { load(); }, [load]);

  const setParams = useCallback((patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  // keep the input in step with the URL (back/forward, header search box)
  const [prevQ, setPrevQ] = useState(qParam);
  const [pushedQ, setPushedQ] = useState(qParam);
  // (skip when the change is our own debounced push, so characters typed meanwhile are not overwritten)
  if (prevQ !== qParam) { setPrevQ(qParam); if (qParam !== pushedQ) { setPushedQ(qParam); setDraft(qParam); } }
  // debounce typing into the URL
  useEffect(() => {
    if (draft === qParam) return;
    const h = setTimeout(() => { setPushedQ(draft.trim() ? draft : ""); setParams({ q: draft.trim() ? draft : null }); }, 450);
    return () => clearTimeout(h);
  }, [draft, qParam, setParams]);

  // voice: live transcript flows into the editable input; apply when the user stops
  const [prevTranscript, setPrevTranscript] = useState(voice.transcript);
  if (prevTranscript !== voice.transcript) { setPrevTranscript(voice.transcript); if (voice.transcript) setDraft(voice.transcript); }
  useEffect(() => {
    if (wasListening.current && !voice.listening && voice.transcript.trim()) setParams({ q: voice.transcript.trim() });
    wasListening.current = voice.listening;
  }, [voice.listening, voice.transcript, setParams]);

  const parsed = useMemo(() => parseNlQuery(qParam), [qParam]);
  const droppedKeys = dismissed.q === qParam ? dismissed.keys : [];
  const chips = parsed.chips.filter((c) => !droppedKeys.includes(c.key));
  const dropChip = (key: string) => setDismissed({ q: qParam, keys: [...droppedKeys, key] });

  const search = useMemo(() => {
    if (!schemes) return null;
    const base = chipsToQuery(chips, parsed.keywords);
    // explicit dropdowns replace the same dimension coming from the phrase
    const q = {
      ...base,
      categories: cat ? [cat] : base.categories,
      jurisdictions: jur ? [jur] : base.jurisdictions,
      needs: need ? [need] : base.needs,
    };
    return searchSchemes(schemes, q);
  }, [schemes, chips, parsed.keywords, cat, jur, need]);

  const items = useMemo(() => {
    if (!search) return [];
    let list = search.items;
    if (match && results) list = list.filter((s) => results[s.id]?.overall === match);
    const plain = !qParam.trim() && !cat && !jur && !need;
    if (plain && results) list = [...list].sort((a, b) => MATCH_ORDER[results[a.id].overall] - MATCH_ORDER[results[b.id].overall]);
    return list;
  }, [search, match, results, qParam, cat, jur, need]);

  const anyFilter = !!(qParam || cat || jur || need || match);
  const clearAll = () => { setDraft(""); setParams({ q: null, cat: null, jur: null, need: null, match: null }); };
  const submit = (e: React.FormEvent) => { e.preventDefault(); setParams({ q: draft.trim() ? draft : null }); };
  const toggleMic = () => { if (voice.listening) voice.stop(); else { voice.reset(); voice.start(); } };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pb-32 pt-6 md:px-8 md:pt-10">
      <SectionTitle as="h1">{t("schemes.title")}</SectionTitle>
      <p className="-mt-2 mb-5 max-w-3xl text-muted">{t("schemes.subtitle")}</p>

      <form role="search" onSubmit={submit} className="space-y-3">
        <div className="flex flex-wrap gap-2 sm:flex-nowrap">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
            <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={t("schemes.searchLabel")} placeholder={t("schemes.searchPlaceholder")}
              className="min-h-[var(--tap)] w-full rounded-xl border border-[#cfc9c0] bg-white pl-11 pr-4 text-base placeholder:text-[#7b867f] focus:border-brand" />
          </div>
          <button type="button" onClick={toggleMic} disabled={!voice.supported} aria-pressed={voice.listening}
            aria-label={voice.listening ? t("schemes.micStop") : t("schemes.micStart")}
            className={cn("inline-flex min-h-[var(--tap)] min-w-[var(--tap)] items-center justify-center gap-2 rounded-xl border px-3 font-semibold disabled:opacity-50",
              voice.listening ? "border-brand bg-brand text-white pulse-ring" : "border-brand bg-white text-brand-strong hover:bg-peach")}>
            {voice.listening ? <MicOff className="size-5" aria-hidden /> : <Mic className="size-5" aria-hidden />}
            <span className="hidden sm:inline">{voice.listening ? t("schemes.micStop") : t("schemes.micStart")}</span>
          </button>
          <Button type="submit" className="hidden sm:inline-flex" icon={<Search className="size-4" aria-hidden />}>{t("act.search")}</Button>
        </div>
        <p className="text-sm text-muted" role="status" aria-live="polite">
          {voice.listening ? t("schemes.listening")
            : voice.error === "denied" ? t("schemes.voiceDenied")
            : voice.error && voice.error !== "aborted" ? t("schemes.voiceError")
            : !voice.supported ? t("schemes.voiceUnsupported") : t("schemes.searchHint")}
        </p>
      </form>

      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2" aria-label={t("schemes.understoodAs")}>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest"><Sparkles className="size-4" aria-hidden />{t("schemes.understoodAs")}</span>
          {chips.map((c) => (
            <span key={c.key} className="inline-flex items-center gap-1 rounded-full bg-peach py-1 pl-3 pr-1 text-sm font-semibold text-brand-strong">
              {chipLabel(c, t)}
              <button type="button" onClick={() => dropChip(c.key)} aria-label={t("schemes.removeChip", { name: chipLabel(c, t) })} className="grid size-7 place-items-center rounded-full hover:bg-peach-deep">
                <X className="size-4" aria-hidden />
              </button>
            </span>
          ))}
          {parsed.keywords.length > 0 && <span className="text-sm text-muted">{t("schemes.keywords", { words: parsed.keywords.join(", ") })}</span>}
        </div>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FilterSelect label={t("schemes.filterCategory")} value={cat} onChange={(v) => setParams({ cat: v || null })}>
          <option value="">{t("schemes.all")}</option>
          {SCHEME_CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}
        </FilterSelect>
        <FilterSelect label={t("schemes.filterJurisdiction")} value={jur} onChange={(v) => setParams({ jur: v || null })}>
          <option value="">{t("schemes.all")}</option>
          <option value="central">{t("jur.central")}</option>
          <option value="maharashtra">{t("jur.maharashtra")}</option>
        </FilterSelect>
        <FilterSelect label={t("schemes.filterNeed")} value={need} onChange={(v) => setParams({ need: v || null })}>
          <option value="">{t("schemes.all")}</option>
          {NEED_IDS.map((n) => <option key={n} value={n}>{t(`schemes.need.${n}`)}</option>)}
        </FilterSelect>
        <div>
          <FilterSelect label={t("schemes.filterMatch")} value={match ? MATCH_PARAM_REV[match] : ""} disabled={!hasProfile} describedBy="match-help"
            onChange={(v) => setParams({ match: v || null })}>
            <option value="">{t("schemes.all")}</option>
            {MATCH_VALUES.map((m) => <option key={m} value={MATCH_PARAM_REV[m]}>{t(MATCH_LABEL[m])}</option>)}
          </FilterSelect>
        </div>
      </div>
      <p id="match-help" className="mt-2 flex items-start gap-1.5 text-sm text-muted">
        {hydrated && !hasProfile && <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />}
        <span>
          {!hydrated ? "" : hasProfile ? (isDependent && profile ? t("schemes.matchFor", { name: profile.displayName }) : t("schemes.matchHelpProfile"))
            : <>{t("schemes.matchHelpAnon")} <Link href={ROUTES.login} className="font-semibold text-brand-strong underline">{t("nav.login")}</Link></>}
        </span>
      </p>

      <div className="mt-6" aria-live="polite">
        {loadError ? (
          <Banner tone="danger" title={t("state.error")} action={<Button variant="secondary" size="sm" onClick={() => { setLoadError(false); load(); }}>{t("act.retry")}</Button>} />
        ) : !schemes ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" role="status"><span className="sr-only">{t("state.loading")}</span>{[0, 1, 2].map((i) => <Skeleton key={i} className="h-80" />)}</div>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-forest">{t("schemes.count", { n: items.length })}</p>
              {anyFilter && <button type="button" onClick={clearAll} className="min-h-[var(--tap)] rounded-lg px-3 text-sm font-semibold text-brand-strong underline">{t("schemes.clearFilters")}</button>}
            </div>
            {search?.relaxed && items.length > 0 && <Banner tone="info" className="mb-4">{t("schemes.relaxed")}</Banner>}
            {items.length === 0 ? (
              <EmptyState icon={<Search className="size-6" aria-hidden />} title={t("schemes.noResults")} body={t("schemes.noResultsBody")}
                action={<Button onClick={clearAll}>{t("schemes.clearFilters")}</Button>} />
            ) : (
              <ul className={cn("grid gap-5", easy ? "grid-cols-1 md:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-3")}>
                {items.map((s) => <li key={s.id}><SchemeCard scheme={s} match={results?.[s.id]?.overall ?? null} /></li>)}
              </ul>
            )}
          </>
        )}
      </div>
      <CompareTray />
    </div>
  );
}

function FilterSelect({ label, value, onChange, children, disabled, describedBy }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode; disabled?: boolean; describedBy?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-semibold">{label}</span>
      <Select value={value} disabled={disabled} aria-describedby={describedBy} onChange={(e) => onChange(e.target.value)}>{children}</Select>
    </label>
  );
}
