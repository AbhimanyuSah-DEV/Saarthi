"use client";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";

/** Safe access error: no details about what exists behind the path (PDF §02). */
export function AccessDenied() {
  const { t } = useT();
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="grid size-16 place-items-center rounded-full bg-danger-soft text-danger"><ShieldAlert className="size-8" aria-hidden /></div>
      <h1 className="text-2xl font-bold">{t("access.denied.title")}</h1>
      <p className="text-muted">{t("access.denied.body")}</p>
      <div className="flex flex-wrap justify-center gap-3"><Button href={ROUTES.home}>{t("act.goHome")}</Button><Button href={ROUTES.login} variant="secondary">{t("nav.login")}</Button></div>
    </div>
  );
}
