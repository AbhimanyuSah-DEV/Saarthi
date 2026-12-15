"use client";
import Link from "next/link";
import { ExternalLink, FileSearch, MapPin, ShieldAlert, UserX } from "lucide-react";
import { Banner, Button } from "@/components/ui";
import { PageHeader } from "@/components/landing/PageHeader";
import { Section } from "@/components/landing/Section";
import { FaqList } from "@/components/landing/Faq";
import { PortalList, CYBERCRIME_URL } from "@/components/landing/Portals";
import { ResetDemo } from "@/components/landing/ResetDemo";
import { TalkButton } from "@/components/layout/TalkButton";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";

export default function SupportPage() {
  const { t } = useT();
  const quick = [
    { href: ROUTES.helpScam, icon: ShieldAlert, title: t("landing.hub.scam"), body: t("landing.support.scam") },
    { href: ROUTES.helpNotice, icon: FileSearch, title: t("landing.hub.notice"), body: t("landing.support.notice") },
    { href: ROUTES.helpAssistance, icon: MapPin, title: t("landing.hub.assist"), body: t("landing.support.centres") },
  ];
  return (
    <>
      <PageHeader title={t("landing.support.title")} sub={t("landing.support.sub")} />

      <Section id="quick" title={t("landing.support.quick")}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-3 rounded-panel border border-brand/30 bg-peach p-5">
            <h3 className="text-lg font-bold">{t("nav.talk")}</h3>
            <p className="flex-1 text-muted">{t("landing.support.talk")}</p>
            <TalkButton variant="block" />
          </div>
          {quick.map(({ href, icon: Icon, title, body }) => (
            <Link key={href} href={href} className="group flex flex-col gap-3 rounded-panel border border-line bg-white p-5 shadow-card transition-shadow hover:shadow-pop">
              <span className="grid size-11 place-items-center rounded-xl bg-peach text-brand-strong"><Icon className="size-6" aria-hidden /></span>
              <h3 className="text-lg font-bold">{title}</h3>
              <p className="flex-1 text-muted">{body}</p>
              <span className="font-semibold text-brand-strong underline-offset-2 group-hover:underline">{t("landing.hub.open")}</span>
            </Link>
          ))}
        </div>
        <Banner tone="info" className="mt-6 max-w-3xl"><span className="flex items-start gap-2"><UserX className="mt-0.5 size-4 shrink-0" aria-hidden />{t("landing.support.humans")}</span></Banner>
      </Section>

      <Section id="fraud" tone="peach">
        <div className="grid items-center gap-6 rounded-panel border border-danger/30 bg-white p-6 md:grid-cols-[1fr_auto] md:p-8">
          <div>
            <h2 className="flex items-center gap-3 text-2xl font-bold"><ShieldAlert className="size-7 text-danger" aria-hidden />{t("landing.support.cyber.title")}</h2>
            <p className="mt-3 max-w-3xl text-lg">{t("landing.support.cyber.body")}</p>
          </div>
          <div className="flex flex-col gap-3">
            <Button href={ROUTES.helpScam}>{t("landing.support.cyber.check")}</Button>
            <Button href={CYBERCRIME_URL} external variant="secondary" iconRight={<ExternalLink className="size-4" aria-hidden />}>{t("landing.support.cyber.report")}</Button>
          </div>
        </div>
      </Section>

      <Section id="official" title={t("landing.support.officialTitle")} intro={t("landing.support.officialBody")}>
        <PortalList />
      </Section>

      <Section id="faq" tone="white" title={t("landing.support.faq")}>
        <FaqList className="max-w-4xl" />
      </Section>

      <Section id="reset"><div className="max-w-3xl"><ResetDemo /></div></Section>
    </>
  );
}
