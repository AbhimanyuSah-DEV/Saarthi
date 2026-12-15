"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { loginDemo, postLoginPath } from "@/services/auth";
import { Section } from "./Section";

/** Example journey: a Marathi-speaking farmer (synthetic persona). */
export function Journey() {
  const { t } = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const tryAsRamesh = async () => {
    setBusy(true);
    try {
      const res = await loginDemo("demo-ramesh");
      if (res.ok) router.push(postLoginPath(res.data.user));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section id="journey" tone="peach" eyebrow={t("landing.story.eyebrow")} title={t("landing.story.title")}>
      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,15rem)_1fr] lg:gap-12">
        <figure className="mx-auto w-full max-w-[15rem] md:mx-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/farmer-turban.jpg" alt={t("landing.story.photoAlt")} width={256} height={536} loading="lazy"
            className="aspect-[3/4] w-full rounded-panel object-cover object-top shadow-card" />
          <figcaption className="mt-3"><Badge tone="demo">DEMO</Badge> <span className="text-sm text-muted">{t("landing.story.tag")}</span></figcaption>
        </figure>
        <div>
          <ol className="space-y-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n} className="flex gap-4 rounded-card bg-white p-4 shadow-card">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand font-bold text-white" aria-hidden>{n}</span>
                <p className="pt-0.5 text-lg">{t(`landing.story.s${n}`)}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-sm font-medium text-forest">{t("landing.story.limit")}</p>
          <Button className="mt-5" loading={busy} onClick={() => void tryAsRamesh()} iconRight={<ArrowRight className="size-5" aria-hidden />}>{t("landing.story.cta")}</Button>
        </div>
      </div>
    </Section>
  );
}
