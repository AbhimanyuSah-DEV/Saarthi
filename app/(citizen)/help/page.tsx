"use client";
import Link from "next/link";
import { CircleHelp, ExternalLink, FileSearch, HandHeart, MapPin, Mic, ShieldAlert, WifiOff, type LucideIcon } from "lucide-react";
import { Banner, Card } from "@/components/ui";
import { PortalList } from "@/components/landing/Portals";
import { useT } from "@/lib/i18n/useT";
import { useAssistant } from "@/store/ui";
import { ROUTES } from "@/lib/routes";

/** Help & Support hub. Plain text and links only so it stays usable on a weak connection. */
export default function HelpHub() {
  const { t } = useT();
  const openAssistant = useAssistant((s) => s.openAssistant);
  const cards: { href: string; icon: LucideIcon; title: string; body: string }[] = [
    { href: ROUTES.support, icon: CircleHelp, title: t("landing.hub.faq"), body: t("landing.hub.faqBody") },
    { href: ROUTES.helpScam, icon: ShieldAlert, title: t("landing.hub.scam"), body: t("landing.hub.scamBody") },
    { href: ROUTES.helpNotice, icon: FileSearch, title: t("landing.hub.notice"), body: t("landing.hub.noticeBody") },
    { href: ROUTES.helpAssistance, icon: MapPin, title: t("landing.hub.assist"), body: t("landing.hub.assistBody") },
    { href: ROUTES.access, icon: HandHeart, title: t("landing.hub.access"), body: t("landing.hub.accessBody") },
  ];
  const cardCls = "group flex h-full flex-col gap-2 rounded-panel border border-line bg-white p-5 shadow-card transition-shadow hover:shadow-pop";
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header>
        <h1 className="text-3xl font-extrabold md:text-4xl">{t("landing.hub.title")}</h1>
        <p className="mt-2 text-lg text-muted">{t("landing.hub.sub")}</p>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <li>
          <button type="button" onClick={() => openAssistant({ voice: true })} className={`${cardCls} w-full border-brand/40 bg-peach text-left`}>
            <span className="grid size-11 place-items-center rounded-xl bg-brand text-white"><Mic className="size-6" aria-hidden /></span>
            <span className="text-lg font-bold">{t("landing.hub.talk")}</span>
            <span className="flex-1 text-muted">{t("landing.hub.talkBody")}</span>
            <span className="font-semibold text-brand-strong">{t("landing.hub.open")}</span>
          </button>
        </li>
        {cards.map(({ href, icon: Icon, title, body }) => (
          <li key={href}>
            <Link href={href} className={cardCls}>
              <span className="grid size-11 place-items-center rounded-xl bg-peach text-brand-strong"><Icon className="size-6" aria-hidden /></span>
              <span className="text-lg font-bold">{title}</span>
              <span className="flex-1 text-muted">{body}</span>
              <span className="font-semibold text-brand-strong group-hover:underline">{t("landing.hub.open")}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="hub-checklist">
        <Card tone="pale">
          <h2 id="hub-checklist" className="mb-3 text-xl font-bold">{t("landing.hub.checklist.title")}</h2>
          <ul className="list-disc space-y-2 pl-5">{[1, 2, 3, 4].map((n) => <li key={n}>{t(`landing.hub.c${n}`)}</li>)}</ul>
        </Card>
      </section>

      <section aria-labelledby="hub-portals">
        <h2 id="hub-portals" className="mb-1 flex items-center gap-2 text-xl font-bold"><ExternalLink className="size-5 text-brand-strong" aria-hidden />{t("landing.hub.portals")}</h2>
        <p className="mb-4 text-muted">{t("landing.hub.portalsBody")} {t("landing.support.officialBody")}</p>
        <PortalList />
      </section>

      <Banner tone="info" title={t("landing.hub.offline.title")}>
        <span className="flex items-start gap-2"><WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />{t("landing.hub.offline.body")}</span>
      </Banner>
    </div>
  );
}
