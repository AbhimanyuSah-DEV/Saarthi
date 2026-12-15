"use client";
import { useEffect, type ReactNode } from "react";
import { rehydrateAll, useHydration } from "@/store/persist";
import { TEXT_SCALE, useSession } from "@/store/session";
import { hydrateFromServer } from "@/services/sync";
import { DemoBanner, OfflineBanner } from "./Banners";
import { Toaster } from "@/components/ui/Toaster";
import { AssistantHost } from "@/components/ai/AssistantHost";
import { ServiceWorkerRegister } from "@/components/help/ServiceWorkerRegister";

/** Rehydrates persisted demo stores AFTER mount (no SSR mismatch) and syncs <html> with session prefs. */
export function Providers({ children }: { children: ReactNode }) {
  const setHydrated = useHydration((s) => s.set);
  const locale = useSession((s) => s.locale);
  const mode = useSession((s) => s.uiMode);
  const size = useSession((s) => s.textSize);

  useEffect(() => {
    void Promise.resolve(rehydrateAll())
      .then(() => hydrateFromServer())
      .finally(setHydrated);
  }, [setHydrated]);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  useEffect(() => { document.documentElement.dataset.mode = mode; }, [mode]);
  useEffect(() => { document.documentElement.style.setProperty("--user-scale", String(TEXT_SCALE[size])); }, [size]);

  return (
    <>
      <DemoBanner />
      <OfflineBanner />
      {children}
      <AssistantHost />
      <Toaster />
      <ServiceWorkerRegister />
    </>
  );
}
