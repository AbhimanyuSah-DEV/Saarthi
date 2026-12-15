"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ChevronLeft, Mail, Smartphone } from "lucide-react";
import { Banner, Button, Field, Input, RadioCards } from "@/components/ui";
import { GoogleMark } from "@/components/auth/AuthParts";
import { authErrorText, useNextParam, withNext } from "@/components/auth/authUtil";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import {
  getPendingOtp, isStrongEnough, isValidEmail, isValidMobile, isValidName, postLoginPath, requestOtp, signupWithPassword,
} from "@/services/auth";

type Mode = "mobile" | "email";
type Method = "password" | "otp";
interface Errors { exists?: boolean; name?: string; mobile?: string; email?: string; password?: string; confirm?: string; form?: string }

export default function SignupPage() {
  const { t } = useT();
  const router = useRouter();
  const next = useNextParam();
  const [mode, setMode] = useState<Mode>("mobile");
  const [method, setMethod] = useState<Method>("password");
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const validate = (): Errors => {
    const e: Errors = {};
    if (!isValidName(name)) e.name = t("auth.err.name");
    if (mode === "mobile" && !isValidMobile(mobile)) e.mobile = t("auth.err.mobile");
    if (mode === "email") {
      if (!isValidEmail(email)) e.email = t("auth.err.email");
      if (method === "password") {
        if (!isStrongEnough(password)) e.password = t("auth.err.weakPassword");
        else if (password !== confirm) e.confirm = t("auth.err.mismatch");
      }
    }
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      if (mode === "email" && method === "password") {
        const res = await signupWithPassword({ name, email, password, confirm });
        if (res.ok) { router.replace(postLoginPath(res.data.user, next)); return; }
        setErrors(res.code === "invalid_email" ? { email: authErrorText(t, res) } : { form: authErrorText(t, res), exists: res.code === "account_exists" });
        return;
      }
      const res = await requestOtp({ purpose: "signup", kind: mode, value: mode === "mobile" ? mobile : email, name });
      if (res.ok || (res.code === "cooldown" && getPendingOtp())) { router.push(withNext(ROUTES.verify, next)); return; }
      const text = authErrorText(t, res);
      setErrors(res.code === "invalid_mobile" ? { mobile: text } : res.code === "invalid_email" ? { email: text } : res.code === "invalid_name" ? { name: text } : { form: text, exists: res.code === "account_exists" });
    } catch {
      setErrors({ form: t("auth.err.generic") });
    } finally {
      setBusy(false);
    }
  };

  const otpFlow = mode === "mobile" || method === "otp";

  return (
    <div className="pt-2 md:pt-6">
      <div className="mx-auto grid max-w-4xl overflow-hidden rounded-panel border border-line bg-white shadow-card md:grid-cols-[1fr_1.1fr]">
        <div className="relative hidden min-h-[34rem] md:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/farmer-turban.jpg" alt={t("auth.signup.photoAlt")} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#18251f]/70 via-transparent to-peach/20" aria-hidden />
          <p className="absolute bottom-6 left-6 right-6 text-xl font-bold leading-snug text-white">{t("auth.signup.photoCaption")}</p>
        </div>

        <div className="relative p-6 md:p-9">
          <Link href={ROUTES.language} aria-label={t("auth.back")} className="mb-2 inline-grid size-11 place-items-center rounded-full hover:bg-peach md:hidden"><ChevronLeft className="size-6" aria-hidden /></Link>
          <h1 className="text-2xl font-bold md:text-3xl">{t("auth.signup.title")}</h1>
          <p className="mt-1.5 text-muted">{t("auth.signup.sub")}</p>

          <form onSubmit={(ev) => void submit(ev)} noValidate className="mt-6 space-y-4">
            {errors.form && <Banner tone="danger">{errors.form}{" "}{errors.exists && <Link href={withNext(ROUTES.login, next)} className="font-semibold underline">{t("auth.signup.login")}</Link>}</Banner>}

            <Field label={t("auth.signup.name")} required error={errors.name}>
              {(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("auth.signup.namePh")} autoComplete="name" maxLength={80} />}
            </Field>

            {mode === "mobile" ? (
              <Field label={t("auth.signup.mobile")} required help={t("auth.signup.mobileHelp")} error={errors.mobile}>
                {(a) => (
                  <div className="flex gap-2">
                    <span className="grid min-h-[var(--tap)] place-items-center rounded-xl border border-[#cfc9c0] bg-[#f6f3ee] px-3 font-semibold" aria-hidden>+91</span>
                    <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} value={mobile} onChange={(e) => setMobile(e.target.value.replace(/[^\d\s]/g, ""))}
                      placeholder={t("auth.signup.mobilePh")} inputMode="numeric" autoComplete="tel-national" maxLength={12} aria-label={`+91 ${t("auth.signup.mobile")}`} />
                  </div>
                )}
              </Field>
            ) : (
              <>
                <Field label={t("auth.signup.email")} required error={errors.email}>
                  {(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("auth.signup.emailPh")} autoComplete="email" maxLength={120} />}
                </Field>
                <RadioCards<Method> name="signup-method" legend={t("auth.signup.method")} columns={2} value={method} onChange={setMethod}
                  options={[{ value: "password", label: t("auth.signup.methodPassword") }, { value: "otp", label: t("auth.signup.methodOtp") }]} />
                {method === "password" && (
                  <>
                    <Field label={t("auth.signup.password")} required help={t("auth.signup.passwordHelp")} error={errors.password}>
                      {(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" maxLength={128} />}
                    </Field>
                    <Field label={t("auth.signup.confirm")} required error={errors.confirm}>
                      {(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" maxLength={128} />}
                    </Field>
                  </>
                )}
              </>
            )}

            <Button type="submit" full size="lg" loading={busy}>{otpFlow ? t("auth.signup.sendOtp") : t("auth.signup.create")}</Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-sm text-muted" aria-hidden><span className="h-px flex-1 bg-line" />{t("auth.signup.or")}<span className="h-px flex-1 bg-line" /></div>

          <div className="space-y-3">
            <button type="button" disabled aria-describedby="google-off" className="flex min-h-[var(--tap)] w-full items-center justify-center gap-2 rounded-xl border border-[#cfc9c0] bg-white px-4 font-semibold opacity-60">
              <GoogleMark />{t("auth.signup.google")}
            </button>
            <p id="google-off" className="text-center text-sm text-muted">{t("auth.signup.googleOff")}</p>
            <Button variant="ghost" full onClick={() => { setMode(mode === "mobile" ? "email" : "mobile"); setErrors({}); }}
              icon={mode === "mobile" ? <Mail className="size-5" aria-hidden /> : <Smartphone className="size-5" aria-hidden />}>
              {mode === "mobile" ? t("auth.signup.useEmail") : t("auth.signup.useMobile")}
            </Button>
          </div>

          <p className="mt-5 text-center text-sm">{t("auth.signup.have")}{" "}<Link href={withNext(ROUTES.login, next)} className="font-semibold text-brand-strong underline">{t("auth.signup.login")}</Link></p>
          <p className="mt-3 text-center text-xs text-muted">{t("auth.signup.privacy")}</p>
        </div>
      </div>
    </div>
  );
}
