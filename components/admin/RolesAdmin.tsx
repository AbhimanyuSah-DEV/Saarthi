"use client";
import { Check, Lock, Minus } from "lucide-react";
import { Banner, PageSkeleton } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { toast } from "@/store/ui";
import { PageHeader, Panel } from "./parts";
import { useT } from "@/lib/i18n/useT";
import { MATRIX_ROLES, PERMISSIONS, isGranted, matrixKey } from "@/lib/roles";
import { useAdminConfig } from "@/store/admin-config";
import { useAnalytics } from "@/store/analytics";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import { cn } from "@/lib/utils";

const GROUPS = ["citizen", "delegated", "staff", "never"] as const;

export function RolesAdmin() {
  const { t } = useT();
  const hydrated = useHydrated();
  const overrides = useAdminConfig((s) => s.roleOverrides);
  const toggle = useAdminConfig((s) => s.toggleRole);
  const resetRoles = useAdminConfig((s) => s.resetRoles);
  const actor = useSession((s) => s.user?.id ?? "unknown");
  if (!hydrated) return <PageSkeleton />;

  const onToggle = (role: (typeof MATRIX_ROLES)[number], perm: (typeof PERMISSIONS)[number]["id"], on: boolean) => {
    toggle(role, perm, on);
    useAnalytics.getState().logAudit({ actorId: actor, action: "role.simulated", resourceId: `${role}:${perm}`, meta: { granted: on } });
    toast({ tone: "info", text: t("admin.roles.simulated") });
  };
  const changed = Object.keys(overrides).length;

  return (
    <div>
      <PageHeader title={t("admin.roles.title")} subtitle={t("admin.roles.subtitle")} demo
        action={<Button variant="secondary" size="sm" onClick={() => { resetRoles(); toast({ tone: "success", text: t("admin.roles.resetDone") }); }} disabled={!changed}>{t("admin.roles.reset")}</Button>} />
      <Banner tone="info" title={t("admin.roles.noteTitle")} className="mb-4">{t("admin.roles.note")}</Banner>
      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <caption className="sr-only">{t("admin.roles.title")}</caption>
            <thead><tr className="border-b border-line text-xs text-muted">
              <th scope="col" className="py-2 pr-3 font-semibold">{t("admin.roles.permission")}</th>
              {MATRIX_ROLES.map((r) => <th key={r} scope="col" className="px-2 py-2 text-center font-semibold">{t(`admin.role.${r}`)}</th>)}
            </tr></thead>
            {GROUPS.map((g) => (
              <tbody key={g}>
                <tr className="bg-peach/50"><th colSpan={MATRIX_ROLES.length + 1} scope="colgroup" className="px-2 py-1.5 text-xs font-bold uppercase tracking-wide text-forest">{t(`admin.roles.group.${g}`)}</th></tr>
                {PERMISSIONS.filter((p) => p.group === g).map((p) => (
                  <tr key={p.id} className="border-b border-line/60">
                    <th scope="row" className="py-2 pr-3 font-medium">
                      <span className="flex items-start gap-1.5">{p.locked && <Lock className="mt-0.5 size-3.5 shrink-0 text-muted" aria-label={t("admin.roles.locked")} />}<span>{t(`admin.perm.${p.id}`)}<span className="block text-xs font-normal text-muted">{t(`admin.perm.${p.id}.scope`)}</span></span></span>
                    </th>
                    {MATRIX_ROLES.map((r) => {
                      const on = isGranted(r, p.id, overrides);
                      const label = `${t(`admin.perm.${p.id}`)} · ${t(`admin.role.${r}`)}`;
                      return (
                        <td key={r} className="px-2 py-1 text-center">
                          {p.locked ? (
                            <span className={cn("inline-flex min-h-9 items-center gap-1 text-xs font-semibold", on ? "text-forest" : "text-muted")} aria-label={`${label}: ${on ? t("admin.roles.yes") : t("admin.roles.no")}`}>
                              {on ? <Check className="size-4" aria-hidden /> : <Minus className="size-4" aria-hidden />}{on ? t("admin.roles.yes") : t("admin.roles.no")}
                            </span>
                          ) : (
                            <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onToggle(r, p.id, !on)}
                              className={cn("inline-flex min-h-10 min-w-16 items-center justify-center gap-1 rounded-full border px-3 text-xs font-semibold", on ? "border-forest bg-pale text-forest" : "border-line bg-white text-muted", overrides[matrixKey(r, p.id)] !== undefined && "ring-2 ring-brand/50")}>
                              {on ? <Check className="size-4" aria-hidden /> : <Minus className="size-4" aria-hidden />}{on ? t("admin.roles.yes") : t("admin.roles.no")}
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </Panel>
    </div>
  );
}
