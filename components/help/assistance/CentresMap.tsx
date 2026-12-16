"use client";
import { useMemo, useState } from "react";
import { Building2, Clock, ExternalLink, LocateFixed, MapPin, Navigation, Phone, Search, ShieldCheck } from "lucide-react";
import { Badge, Banner, Button, Card, Input } from "@/components/ui";
import { ASSISTANCE_CATEGORIES, type AssistanceCategory, type District } from "@/data/assistance-centres";
import { findNearbyCentres, nearestDistrictFromCoords, type NearbyCentre } from "@/data/centres-directory";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";

type FilterCat = "all" | Exclude<AssistanceCategory["id"], "helplines">;

export function CentresMap({
  district,
  onDetectDistrict,
  onSelectCentre,
}: {
  district: District | null;
  onDetectDistrict?: (d: District) => void;
  onSelectCentre?: (c: NearbyCentre) => void;
}) {
  const { t, tx } = useT();
  const [cat, setCat] = useState<FilterCat>("all");
  const [query, setQuery] = useState("");
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "busy" | "ok" | "denied">("idle");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const centres = useMemo(
    () =>
      findNearbyCentres({
        districtId: district?.id ?? null,
        lat: gps?.lat ?? null,
        lng: gps?.lng ?? null,
        category: cat,
        query,
        strictQuery: true,
        limit: 12,
      }),
    [district?.id, gps?.lat, gps?.lng, cat, query],
  );

  const activeCentre = useMemo(
    () => centres.find((c) => c.id === selectedId) ?? centres[0] ?? null,
    [centres, selectedId],
  );

  const locateMe = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("denied");
      return;
    }
    setGpsStatus("busy");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setGps(coords);
        setGpsStatus("ok");
        const nearest = nearestDistrictFromCoords(coords.lat, coords.lng);
        onDetectDistrict?.(nearest);
        setSelectedId(null);
      },
      () => {
        setGpsStatus("denied");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120_000 },
    );
  };

  const placeCategories = ASSISTANCE_CATEGORIES.filter((c): c is AssistanceCategory & { id: Exclude<AssistanceCategory["id"], "helplines"> } => c.hasPlace && c.id !== "helplines");

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-forest">
            <MapPin className="size-5 text-brand" aria-hidden />
            {t("help.assist.mapTitle")}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-muted">{t("help.assist.mapSub")}</p>
        </div>
        <Button
          type="button"
          variant="soft"
          size="sm"
          loading={gpsStatus === "busy"}
          onClick={locateMe}
          icon={<LocateFixed className="size-4" aria-hidden />}
        >
          {t("help.assist.useGps")}
        </Button>
      </div>

      {gpsStatus === "ok" && district && (
        <Banner tone="success">{t("help.assist.gpsFound", { district: tx(district.name) })}</Banner>
      )}
      {gpsStatus === "denied" && (
        <Banner tone="info">{t("help.assist.gpsDenied")}</Banner>
      )}

      {/* Search & Category filters */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedId(null); }}
            placeholder={t("help.assist.searchCentres")}
            aria-label={t("help.assist.searchCentres")}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label={t("help.assist.categoriesTitle")}>
          <button
            type="button"
            onClick={() => { setCat("all"); setSelectedId(null); }}
            aria-pressed={cat === "all"}
            className={cn(
              "min-h-9 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
              cat === "all" ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:bg-peach",
            )}
          >
            {t("help.assist.filterAll")}
          </button>
          {placeCategories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => { setCat(c.id); setSelectedId(null); }}
              aria-pressed={cat === c.id}
              className={cn(
                "min-h-9 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                cat === c.id ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:bg-peach",
              )}
            >
              {tx(c.name)}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Map + Nearby Centres List */}
      {activeCentre ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="overflow-hidden rounded-panel border border-line bg-canvas shadow-card">
              <iframe
                key={activeCentre.id}
                title={tx(activeCentre.name)}
                src={activeCentre.osmEmbedUrl}
                className="h-[340px] w-full border-0 md:h-[390px]"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>

            <div className="rounded-xl border border-peach-deep bg-peach/60 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={activeCentre.affiliation === "government" ? "success" : "info"} icon={activeCentre.affiliation === "government" ? <ShieldCheck className="size-3.5" aria-hidden /> : <Building2 className="size-3.5" aria-hidden />}>
                    {t(`help.assist.aff.${activeCentre.affiliation}`)}
                  </Badge>
                  <span className="text-xs font-semibold text-forest">{t("help.assist.kmAway", { km: activeCentre.distanceKm })}</span>
                </div>
                <span className="text-xs font-medium text-muted">{t("help.assist.selectedCentre")}</span>
              </div>

              <div>
                <h3 className="text-lg font-bold text-forest">{tx(activeCentre.name)}</h3>
                <p className="text-sm text-ink/80">{tx(activeCentre.locality)} · {tx(activeCentre.landmark)}</p>
              </div>

              <p className="text-sm">
                <span className="font-semibold text-forest">{t("help.assist.services")}:</span> {tx(activeCentre.services)}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5 shrink-0" aria-hidden />
                  <span>{t("help.assist.hours")}: {activeCentre.hours}</span>
                </span>
                <a
                  href={`tel:${activeCentre.phone.replace(/[^+\d]/g, "")}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-forest hover:underline"
                >
                  <Phone className="size-3.5 shrink-0 text-brand" aria-hidden />
                  <span>{t("help.assist.contact")}: {activeCentre.phone}</span>
                </a>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button href={activeCentre.directionsUrl} external size="sm" icon={<Navigation className="size-4" aria-hidden />}>
                  {t("help.assist.getDirections")}
                </Button>
                <Button href={activeCentre.osmUrl} external variant="secondary" size="sm" iconRight={<ExternalLink className="size-3.5" aria-hidden />}>
                  {t("help.assist.openOsm")}
                </Button>
                <Button href={activeCentre.officialUrl} external variant="soft" size="sm" iconRight={<ExternalLink className="size-3.5" aria-hidden />}>
                  {t("help.assist.officialPortal")}
                </Button>
              </div>
            </div>
          </div>

          <ul className="max-h-[560px] space-y-2.5 overflow-y-auto pr-1 lg:col-span-5" aria-label={t("help.assist.mapTitle")}>
            {centres.map((c) => {
              const selected = c.id === activeCentre.id;
              return (
                <li key={c.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => { setSelectedId(c.id); onSelectCentre?.(c); }}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedId(c.id); onSelectCentre?.(c); } }}
                    aria-pressed={selected}
                    className={cn(
                      "cursor-pointer rounded-xl border p-3.5 transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-info",
                      selected ? "border-brand bg-peach shadow-card" : "border-line bg-white hover:bg-canvas",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Badge tone={c.affiliation === "government" ? "success" : "info"}>
                        {t(`help.assist.aff.${c.affiliation}`)}
                      </Badge>
                      <span className="text-xs font-semibold text-muted">{t("help.assist.kmAway", { km: c.distanceKm })}</span>
                    </div>
                    <p className="mt-1.5 font-bold text-ink">{tx(c.name)}</p>
                    <p className="mt-0.5 text-xs text-muted">{tx(c.locality)}</p>
                    <p className="mt-1.5 line-clamp-2 text-xs text-ink/80">{tx(c.services)}</p>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
                        <span>{c.hours}</span>
                        <span className="inline-flex items-center gap-1 font-medium text-ink">
                          <Phone className="size-3 text-brand" aria-hidden />
                          {c.phone}
                        </span>
                      </div>
                      <a
                        href={c.directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-semibold text-brand-strong hover:underline"
                      >
                        <Navigation className="size-3" aria-hidden />
                        {t("help.assist.getDirections")}
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <Banner tone="info">{t("help.assist.noMatches")}</Banner>
      )}
    </Card>
  );
}
