import { Logo } from "@/components/layout/Logo";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";

/** Auth / onboarding-entry pages: minimal chrome so signup, language and profile setup feel like one journey. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[calc(100vh-2rem)] bg-[radial-gradient(ellipse_at_top_right,#FFF0E4,transparent_60%)]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 md:px-8"><Logo /><LanguageSwitcher /></header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-16 md:px-8">{children}</main>
    </div>
  );
}
