"use client";
import { useEffect } from "react";
import { useOfflineReady, usePrefs } from "@/store/prefs";

/**
 * Registers the public-pages service worker (public/sw.js) in production only, so development hot reload is never
 * served from a cache. The worker caches only public, non-sensitive pages/assets and never user-specific routes.
 * Also mirrors the low-data preference onto <html data-low-data> so CSS can react to it.
 */
export function ServiceWorkerRegister() {
  const setStatus = useOfflineReady((s) => s.set);
  const lowData = usePrefs((s) => s.lowData);

  useEffect(() => { document.documentElement.dataset.lowData = lowData ? "on" : "off"; }, [lowData]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    setStatus({ supported: true });
    if (process.env.NODE_ENV !== "production") {
      // development: make sure no stale worker interferes
      void navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => void r.unregister())).catch(() => undefined);
      return;
    }
    let cancelled = false;
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" })
        .then(() => navigator.serviceWorker.ready)
        .then(() => { if (!cancelled) setStatus({ ready: true }); })
        .catch(() => { if (!cancelled) setStatus({ ready: false }); });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => { cancelled = true; window.removeEventListener("load", register); };
  }, [setStatus]);

  return null;
}
