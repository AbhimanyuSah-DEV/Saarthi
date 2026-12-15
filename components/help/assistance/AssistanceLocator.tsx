"use client";
import { useMemo, useState } from "react";
import { MapPin } from "lucide-react";
import { Banner, Card, Field, Input, Select } from "@/components/ui";
import { ASSISTANCE_CATEGORIES, MAHARASHTRA_DISTRICTS, matchDistrict } from "@/data/assistance-centres";
import { useT } from "@/lib/i18n/useT";
import { trackBarrier } from "@/store/analytics";
import { useHydrated } from "@/store/persist";
import { useActiveAnswers } from "@/store/profile";
import { HelpToolShell } from "../HelpToolShell";
import { CategoryCard } from "./CategoryCard";
import { CentresMap } from "./CentresMap";
import { HumanSupport } from "./HumanSupport";

const OTHER = "__other";

export function AssistanceLocator() {
  const { t, tx, locale } = useT();
  const hydrated = useHydrated();
  const answers = useActiveAnswers();
  const [picked, setChoice] = useState<string>("");
  const [other, setOther] = useState("");
  const [touched, setTouched] = useState(false);

  const profileDistrict = answers.district?.status === "known" ? matchDistrict(answers.district.value) : null;
  const profileState = answers.state?.status === "known" && typeof answers.state.value === "string" ? answers.state.value : null;
  const outsideMaharashtra = !!profileState && profileState.trim().toLowerCase() !== "maharashtra";

  // preselect from the profile (never overrides a choice the user already made)
  const choice = touched ? picked : hydrated && profileDistrict ? profileDistrict.id : "";

  const district = useMemo(() => MAHARASHTRA_DISTRICTS.find((d) => d.id === choice) ?? null, [choice]);
  const districtName = choice === OTHER ? (other.trim() ? other.trim().slice(0, 60) : null) : district ? `${district.name.en} Maharashtra` : null;

  return (
    <HelpToolShell tool="assistance" icon={<MapPin className="size-7" aria-hidden />} title={t("help.assist.title")} intro={t("help.assist.intro")}>
      <Banner tone="warn" title={t("help.assist.honestTitle")}>{t("help.assist.honestBody")}</Banner>

      <Card className="space-y-4">
        <h2 className="text-xl font-bold">{t("help.assist.districtTitle")}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label={t("help.assist.districtLabel")} help={profileDistrict && choice === profileDistrict.id ? t("help.assist.fromProfile") : t("help.assist.districtHelp")}>
            {({ id, describedBy }) => (
              <Select id={id} aria-describedby={describedBy} value={choice} onChange={(e) => { setTouched(true); setChoice(e.target.value); }}>
                <option value="">{t("help.assist.choose")}</option>
                {MAHARASHTRA_DISTRICTS.map((d) => <option key={d.id} value={d.id}>{tx(d.name)}</option>)}
                <option value={OTHER}>{t("help.assist.otherDistrict")}</option>
              </Select>
            )}
          </Field>
          {choice === OTHER && (
            <Field label={t("help.assist.otherLabel")} help={t("help.assist.otherHelp")}>
              {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} value={other} maxLength={60} onChange={(e) => setOther(e.target.value)} autoComplete="off" />}
            </Field>
          )}
        </div>
        {outsideMaharashtra && <Banner tone="info">{t("help.assist.otherState")}</Banner>}
        <p className="text-sm text-muted">{t("help.assist.privacy")}</p>
      </Card>

      <CentresMap
        district={district}
        onDetectDistrict={(d) => { setTouched(true); setChoice(d.id); }}
        onSelectCentre={(c) => trackBarrier({ stage: "matching", reason: "assistance_requested", detail: `map_${c.category}`, language: locale })}
      />

      <section aria-labelledby="cats-title" className="space-y-3">
        <h2 id="cats-title" className="text-xl font-bold">{t("help.assist.categoriesTitle")}</h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ASSISTANCE_CATEGORIES.map((c) => (
            <li key={c.id}>
              <CategoryCard cat={c} districtName={districtName} onMapClick={(id) => trackBarrier({ stage: "matching", reason: "assistance_requested", detail: `assist_${id}`, language: locale })} />
            </li>
          ))}
        </ul>
      </section>

      <HumanSupport />
    </HelpToolShell>
  );
}
