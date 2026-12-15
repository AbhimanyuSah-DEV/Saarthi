"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FlaskConical, LogOut } from "lucide-react";
import { Badge, Banner, Button, Field, Input, Tabs } from "@/components/ui";
import { Avatar } from "@/components/layout/Avatar";
import { AuthCard, AuthHeading } from "@/components/auth/AuthParts";
import { authErrorText, useNextParam, withNext } from "@/components/auth/authUtil";
import { DEMO_PASSWORD_HINT, type DemoUser } from "@/data/demo-users";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import { isValidEmail, isValidMobile, listDemoUsers, loginDemo, loginWithPassword, logout, postLoginPath, requestOtp, getPendingOtp } from "@/services/auth";

type Tab = "mobile" | "email" | "demo";

export default function LoginPage() {
  const { t, tx } = useT();
  const router = useRouter();
  const next = useNextParam();
  const user = useSession((s) => s.user);
  const hydrated = useHydrated();
  const [tab, setTab] = useState<Tab>("mobile");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ mobile?: string; email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [busyDemo, setBusyDemo] = useState<string | null>(null);

  const submitMobile = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!isValidMobile(mobile)) { setErrors({ mobile: t("auth.err.mobile") }); return; }
    setBusy(true); setErrors({});
    try {
      const res = await requestOtp({ purpose: "login", kind: "mobile", value: mobile });
      if (res.ok || (res.code === "cooldown" && getPendingOtp())) { router.push(withNext(ROUTES.verify, next)); return; }
      setErrors(res.code === "invalid_mobile" ? { mobile: authErrorText(t, res) } : { form: authErrorText(t, res) });
    } catch { setErrors({ form: t("auth.err.generic") }); } finally { setBusy(false); }
  };

  const submitEmail = async (ev: FormEvent) => {
    ev.preventDefault();
    const e: typeof errors = {};
    if (!isValidEmail(email)) e.email = t("auth.err.email");
    if (!password) e.password = t("auth.err.passwordRequired");
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const res = await loginWithPassword(email, password);
      if (res.ok) { router.replace(postLoginPath(res.data.user, next)); return; }
      setPassword("");
      setErrors({ form: authErrorText(t, res) });
    } catch { setErrors({ form: t("auth.err.generic") }); } finally { setBusy(false); }
  };

  const signInDemo = async (d: DemoUser) => {
    setBusyDemo(d.user.id); setErrors({});
    try {
      const res = await loginDemo(d.user.id);
      if (res.ok) { router.replace(postLoginPath(res.data.user, next)); return; }
      setErrors({ form: authErrorText(t, res) });
    } catch { setErrors({ form: t("auth.err.generic") }); } finally { setBusyDemo(null); }
  };

  return (
    <div className="pt-2 md:pt-6">
      <AuthCard size="md">
        <AuthHeading title={t("auth.login.title")} sub={t("auth.login.sub")} />

        {hydrated && user && (
          <Banner tone="info" className="mb-5" action={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button size="sm" href={postLoginPath(user, next)}>{t("auth.login.continue")}</Button>
              <Button size="sm" variant="secondary" icon={<LogOut className="size-4" aria-hidden />} onClick={() => void logout()}>{t("auth.login.logout")}</Button>
            </div>
          }>{t("auth.login.already", { name: user.name })}</Banner>
        )}

        <Tabs label={t("auth.login.tabs")} value={tab} onChange={(v) => { setTab(v as Tab); setErrors({}); }} tabs={[
          { id: "mobile", label: t("auth.login.tabMobile") }, { id: "email", label: t("auth.login.tabEmail") }, { id: "demo", label: t("auth.login.tabDemo") },
        ]} className="mb-5" />

        {errors.form && <Banner tone="danger" className="mb-4">{errors.form}{" "}{errors.form === t("auth.err.noAccount") && <Link href={withNext(ROUTES.signup, next)} className="font-semibold underline">{t("auth.login.create")}</Link>}</Banner>}

        <div role="tabpanel">
          {tab === "mobile" && (
            <form onSubmit={(e) => void submitMobile(e)} noValidate className="space-y-4">
              <Field label={t("auth.signup.mobile")} required error={errors.mobile}>
                {(a) => (
                  <div className="flex gap-2">
                    <span className="grid min-h-[var(--tap)] place-items-center rounded-xl border border-[#cfc9c0] bg-[#f6f3ee] px-3 font-semibold" aria-hidden>+91</span>
                    <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} value={mobile} onChange={(e) => setMobile(e.target.value.replace(/[^\d\s]/g, ""))}
                      inputMode="numeric" autoComplete="tel-national" placeholder={t("auth.signup.mobilePh")} maxLength={12} aria-label={`+91 ${t("auth.signup.mobile")}`} />
                  </div>
                )}
              </Field>
              <Button type="submit" full size="lg" loading={busy}>{t("auth.signup.sendOtp")}</Button>
            </form>
          )}
          {tab === "email" && (
            <form onSubmit={(e) => void submitEmail(e)} noValidate className="space-y-4">
              <Field label={t("auth.signup.email")} required error={errors.email}>
                {(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder={t("auth.signup.emailPh")} maxLength={120} />}
              </Field>
              <Field label={t("auth.signup.password")} required error={errors.password}>
                {(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={128} />}
              </Field>
              <Button type="submit" full size="lg" loading={busy}>{t("auth.login.submitEmail")}</Button>
              <p className="text-sm text-muted">{t("auth.login.demoPassword", { pw: DEMO_PASSWORD_HINT })}</p>
            </form>
          )}
          {tab === "demo" && (
            <div>
              <p className="mb-4 text-muted">{t("auth.login.demoIntro")}</p>
              <ul className="grid gap-3 sm:grid-cols-2">
                {listDemoUsers().map((d) => (
                  <li key={d.user.id} className="flex flex-col gap-3 rounded-card border border-line bg-canvas p-4">
                    <div className="flex items-start gap-3">
                      <Avatar name={d.user.name} src={d.photo} size={48} />
                      <div className="min-w-0">
                        <p className="font-semibold leading-tight">{tx(d.label)}</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <Badge tone={d.user.role === "citizen" ? "brand" : "info"}>{t(`auth.role.${d.user.role}`)}</Badge>
                          <Badge tone="demo">DEMO</Badge>
                        </div>
                      </div>
                    </div>
                    <p className="flex-1 text-sm text-muted">{tx(d.description)}</p>
                    <p className="text-xs text-muted">{t("auth.login.switchLang", { lang: t(`lang.${d.locale}`) })}</p>
                    <Button variant="soft" full loading={busyDemo === d.user.id} disabled={busyDemo !== null && busyDemo !== d.user.id} onClick={() => void signInDemo(d)} icon={<FlaskConical className="size-4" aria-hidden />}>
                      {t("auth.login.use")}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-6 space-y-2 text-center text-sm">
          <p><Link href="/recover" className="font-semibold text-brand-strong underline">{t("auth.login.forgot")}</Link></p>
          <p>{t("auth.login.new")}{" "}<Link href={withNext(ROUTES.signup, next)} className="font-semibold text-brand-strong underline">{t("auth.login.create")}</Link></p>
        </div>
      </AuthCard>
    </div>
  );
}
