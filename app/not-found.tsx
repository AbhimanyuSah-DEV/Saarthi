"use client";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useT } from "@/lib/i18n/useT";

export default function NotFound() {
  const { t } = useT();
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="grid size-16 place-items-center rounded-full bg-peach text-brand-strong"><SearchX className="size-8" aria-hidden /></div>
      <h1 className="text-2xl font-bold">{t("notfound.title")}</h1>
      <p className="text-muted">{t("notfound.body")}</p>
      <Button href="/">{t("act.goHome")}</Button>
    </div>
  );
}
