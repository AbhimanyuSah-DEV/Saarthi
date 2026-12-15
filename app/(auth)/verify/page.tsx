"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CircleCheck, KeyRound, RefreshCw } from "lucide-react";
import { Banner, Button, EmptyState, Skeleton } from "@/components/ui";
import { AuthCard, AuthHeading, OtpInput } from "@/components/auth/AuthParts";
import { authErrorText, formatCountdown, useNextParam, usePendingOtp, withNext } from "@/components/auth/authUtil";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { cancelPendingOtp, DEMO_OTP, hasPasswordLogin, OTP_LENGTH, postLoginPath, resendOtp, verifyOtp, type OtpPurpose } from "@/services/auth";

const BACK: Record<OtpPurpose, string> = { signup: ROUTES.signup, login: ROUTES.login, recover: "/recover" };

export default function VerifyPage() {
  const { t } = useT();
  const router = useRouter();
  const next = useNextParam();
  const { pending, ready } = usePendingOtp();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [done, setDone] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!ready) {
    return <AuthCard><div className="space-y-4" role="status"><span className="sr-only">{t("state.loading")}</span><Skeleton className="mx-auto h-8 w-2/3" /><Skeleton className="h-16 w-full" /><Skeleton className="h-12 w-full" /></div></AuthCard>;
  }
  if (!pending) {
    return (
      <AuthCard>
        <EmptyState icon={<KeyRound className="size-6" aria-hidden />} title={t("auth.verify.noneTitle")} body={t("auth.verify.noneBody")}
          action={<Button href={ROUTES.login}>{t("auth.verify.toLogin")}</Button>} />
      </AuthCard>
    );
  }

  const expired = now > pending.expiresAt;
  const blocked = pending.locked || pending.attemptsLeft === 0;
  const needsNew = expired || blocked;
  const cooldownS = Math.max(0, Math.ceil((pending.resendAt - now) / 1000));
  const canResend = cooldownS === 0 && pending.sendsLeft > 0;
  const demoEmail = pending.kind === "email";

  const submit = async (value = code) => {
    if (busy || done) return;
    if (value.length !== OTP_LENGTH) { setError(t("auth.err.codeFormat")); return; }
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await verifyOtp(value);
      if (res.ok) {
        setDone(true);
        const { user, purpose } = res.data;
        const dest = purpose === "recover" && !user.isDemo && hasPasswordLogin(user.id) ? "/recover?step=reset" : postLoginPath(user, next);
        router.replace(dest);
        return;
      }
      setError(authErrorText(t, res));
      setCode("");
    } catch {
      setError(t("auth.err.generic"));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setResending(true); setError(null); setNotice(null);
    try {
      const res = await resendOtp();
      if (res.ok) { setCode(""); setNotice(t("auth.verify.sent")); }
      else setError(authErrorText(t, res));
    } catch {
      setError(t("auth.err.generic"));
    } finally {
      setResending(false);
    }
  };

  const changeTarget = () => { cancelPendingOtp(); router.push(withNext(BACK[pending.purpose], next)); };

  return (
    <AuthCard>
      <AuthHeading title={t(demoEmail ? "auth.verify.titleEmail" : "auth.verify.titleMobile")} sub={t("auth.verify.sentTo", { target: pending.maskedTarget })} />
      <Banner tone="info" title={t("auth.demoTitle")} className="mb-6">
        <span className="font-semibold">{t(demoEmail ? "auth.demoNoProviderEmail" : "auth.demoNoProvider", { otp: DEMO_OTP })}</span>
      </Banner>

      {done ? (
        <div role="status" className="flex flex-col items-center gap-3 py-8 text-center text-forest">
          <CircleCheck className="size-12" aria-hidden /><p className="text-lg font-semibold">{t("auth.verify.success")}</p>
        </div>
      ) : (
        <div className="space-y-5">
          <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="space-y-5" noValidate>
            <p id="otp-label" className="text-center text-sm font-semibold">{t("auth.verify.code")}</p>
            <OtpInput value={code} onChange={(v) => { setCode(v); if (error) setError(null); }} disabled={busy || needsNew} invalid={!!error} describedBy={error ? "otp-error" : undefined} onComplete={(v) => void submit(v)} />
            {error && <p id="otp-error" role="alert" className="text-center text-sm font-medium text-danger">{error}</p>}
            {notice && <p role="status" className="text-center text-sm font-medium text-forest">{notice}</p>}
            {expired && <Banner tone="warn">{t("auth.verify.expired")}</Banner>}
            {!expired && blocked && <Banner tone="warn">{t("auth.err.tooMany")}</Banner>}
            <Button type="submit" full size="lg" loading={busy} disabled={needsNew || code.length !== OTP_LENGTH}>{t("auth.verify.submit")}</Button>
          </form>

          <div className="flex flex-col items-center gap-1 text-sm text-muted">
            {!needsNew && <p>{t("auth.verify.expiresIn", { time: formatCountdown(pending.expiresAt - now) })}</p>}
            {!needsNew && <p className={cn(pending.attemptsLeft <= 2 && "font-semibold text-danger")}>{t("auth.verify.attempts", { n: pending.attemptsLeft })}</p>}
            <p>{t("auth.verify.sendsLeft", { n: pending.sendsLeft })}</p>
          </div>

          <div className="grid gap-2">
            {!needsNew && <Button variant="soft" full onClick={() => { setCode(DEMO_OTP); setError(null); }}>{t("auth.verify.useDemo")}</Button>}
            <Button variant={needsNew ? "primary" : "secondary"} full loading={resending} disabled={!canResend} onClick={() => void resend()} icon={<RefreshCw className="size-4" aria-hidden />}>
              {cooldownS > 0 ? t("auth.verify.resendIn", { s: cooldownS }) : t("auth.verify.resend")}
            </Button>
            <Button variant="ghost" full onClick={changeTarget}>{t("auth.verify.change")}</Button>
          </div>
        </div>
      )}
      <p className="mt-5 text-center text-sm"><Link href={ROUTES.home} className="text-muted underline">{t("act.goHome")}</Link></p>
    </AuthCard>
  );
}
