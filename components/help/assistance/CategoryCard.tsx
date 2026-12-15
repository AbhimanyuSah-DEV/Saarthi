"use client";
import { ExternalLink, Map, PhoneOff } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { type AssistanceCategory, mapsSearchUrl } from "@/data/assistance-centres";
import { useT } from "@/lib/i18n/useT";

export function CategoryCard({ cat, districtName, onMapClick }: { cat: AssistanceCategory; districtName: string | null; onMapClick: (id: AssistanceCategory["id"]) => void }) {
  const { t, tx } = useT();
  return (
    <Card className="flex h-full flex-col gap-3">
      <div className="space-y-2">
        <h3 className="text-lg font-bold">{tx(cat.name)}</h3>
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="warn">{t("help.assist.verifyBefore")}</Badge>
          {cat.contact === null && <Badge tone="neutral" icon={<PhoneOff className="size-3.5" aria-hidden />}>{t("help.assist.noContact")}</Badge>}
        </div>
      </div>
      <p className="text-sm">{tx(cat.helpsWith)}</p>
      <p className="text-sm text-muted"><span className="font-semibold text-ink">{t("help.assist.bring")}</span> {tx(cat.bring)}</p>
      {cat.contact && (
        <p className="text-sm">{cat.contact.phone && <span>{cat.contact.phone}</span>} {cat.contact.hours && <span>{cat.contact.hours}</span>}</p>
      )}
      <div className="mt-auto space-y-2 pt-1">
        <p className="text-sm font-semibold">{t("help.assist.officialLinks")}</p>
        <div className="flex flex-col gap-2">
          {cat.links.map((l) => (
            <Button key={l.url} href={l.url} external variant="secondary" size="sm" className="justify-between text-left" iconRight={<ExternalLink className="size-4 shrink-0" aria-hidden />}>{tx(l.label)}</Button>
          ))}
        </div>
        {cat.hasPlace && (
          districtName ? (
            <div className="space-y-1">
              <Button href={mapsSearchUrl(cat.mapsQuery, districtName)} external variant="soft" size="sm" onClick={() => onMapClick(cat.id)} icon={<Map className="size-4" aria-hidden />}>
                {t("help.assist.directions")}
              </Button>
              <p className="text-xs text-muted">{t("help.assist.directionsNote")}</p>
            </div>
          ) : (
            <p className="text-sm text-muted">{t("help.assist.pickDistrictFirst")}</p>
          )
        )}
      </div>
    </Card>
  );
}
