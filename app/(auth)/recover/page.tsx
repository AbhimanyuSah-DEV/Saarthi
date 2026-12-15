"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CircleCheck } from "lucide-react";
import { Banner, Button, Field, Input, Skeleton } from "@/components/ui";
import { AuthCard, AuthHeading } from "@/components/auth/AuthParts";
import { authErrorText, useQueryParam } from "@/components/auth/authUtil";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import {
  getPendingOtp, hasPasswordLogin, hasRecoveryGrant, homePathFor, isStrongEnough, isValidEmail, isValidMobile, requestOtp, resetPassword,
} from "@/services/auth";

export default function RecoverPage() {
  const step = useQueryParam("step");
  return step === "reset" ? <ResetStep /> : <IdentifyStep />;
}

function IdentifyStep() {
  const { t } = useT();
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const trimmed = value.trim();
    const kind = trimmed.includes("@") ? "email" : "mobile";
    if (kind === "email" ? !isValidEmail(trimmed) : !isValidMobile(trimmed)) { setError(t(kind === "email" ? "auth.err.email" : "auth.err.mobile")); return; }
    setBusy(true); setError(null);
    try {
      const res = await requestOtp({ purpose: "recover", kind, value: trimmed });
      if (res.ok || (res.code === "cooldown" && getPendingOtp())) { router.push(ROUTES.verify); return; }
      setError(authErrorText(t, res));
    } catch { setError(t("auth.err.generic")); } finally { setBusy(false); }
  };

  return (
    <div className="pt-2 md:pt-6">
      <AuthCard>
        <AuthHeading title={t("auth.recover.title")} sub={t("auth.recover.sub")} />
        <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
          <Field label={`${t("auth.signup.mobile")} / ${t("auth.signup.email")}`} required error={error}>
            {(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="username" maxLength={120} />}
          </Field>
          <Button type="submit" full size="lg" loading={busy}>{t("auth.recover.send")}</Button>
        </form>
        <p className="mt-5 text-center text-sm"><Link href={ROUTES.login} className="font-semibold text-brand-strong underline">{t("auth.recover.backToLogin")}</Link></p>
      </AuthCard>
    </div>
  );
}

function ResetStep() {
  const { t } = useT();
  const router = useRouter();
  const user = useSession((s) => s.user);
  const hydrated = useHydrated();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ pw?: string; confirm?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!hydrated) return <AuthCard><Skeleton className="h-48 w-full" /></AuthCard>;
  const cont = user ? homePathFor(user) : ROUTES.login;
  const grant = !!user && hasRecoveryGrant();

  if (!user || !grant || user.isDemo || !hasPasswordLogin(user.id)) {
    const body = !user ? t("auth.recover.noGrant") : user.isDemo ? t("auth.recover.demoNote") : !hasPasswordLogin(user.id) ? t("auth.recover.noPassword") : t("auth.recover.noGrant");
    return (
      <div className="pt-2 md:pt-6"><AuthCard>
        <AuthHeading title={t("auth.recover.title")} />
        <Banner tone="info">{body}</Banner>
        <Button href={user ? cont : "/recover"} full className="mt-5">{user ? t("auth.login.continue") : t("auth.recover.send")}</Button>
      </AuthCard></div>
    );
  }

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!isStrongEnough(pw)) { setErrors({ pw: t("auth.err.weakPassword") }); return; }
    if (pw !== confirm) { setErrors({ confirm: t("auth.err.mismatch") }); return; }
    setBusy(true); setErrors({});
    try {
      const res = await resetPassword(pw, confirm);
      if (res.ok) { setSaved(true); return; }
      setErrors({ form: authErrorText(t, res) });
    } catch { setErrors({ form: t("auth.err.generic") }); } finally { setBusy(false); }
  };

  return (
    <div className="pt-2 md:pt-6">
      <AuthCard>
        <AuthHeading title={t("auth.recover.resetTitle")} sub={t("auth.recover.resetSub")} />
        {saved ? (
          <div className="space-y-5" role="status">
            <div className="flex flex-col items-center gap-3 text-center text-forest"><CircleCheck className="size-12" aria-hidden /><p className="font-semibold">{t("auth.recover.done")}</p></div>
            <Button full size="lg" onClick={() => router.replace(cont)}>{t("auth.login.continue")}</Button>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
            {errors.form && <Banner tone="danger">{errors.form}</Banner>}
            <Field label={t("auth.recover.newPassword")} required help={t("auth.signup.passwordHelp")} error={errors.pw}>
              {(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" maxLength={128} />}
            </Field>
            <Field label={t("auth.signup.confirm")} required error={errors.confirm}>
              {(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" maxLength={128} />}
            </Field>
            <Button type="submit" full size="lg" loading={busy}>{t("auth.recover.save")}</Button>
            <Button variant="ghost" full onClick={() => router.replace(cont)}>{t("auth.recover.skip")}</Button>
          </form>
        )}
      </AuthCard>
    </div>
  );
}
