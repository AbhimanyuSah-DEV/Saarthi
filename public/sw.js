/* Saarthi low-internet service worker.
 *
 * PRIVACY RULE: caches ONLY public, non-sensitive, identical-for-everyone content (landing, schemes catalogue,
 * static assets). Anything user-specific is NEVER cached: it always goes to the network and, when offline, shows the
 * generic /offline page instead. Shared devices therefore never keep documents, profiles or applications.
 */
const VERSION = "saarthi-public-v3";
const PRECACHE = ["/offline", "/icon.svg", "/icon-maskable.svg"];

/* Allow-list of pages that may be cached (public, same for every visitor). */
const PUBLIC_PAGES = ["/", "/schemes", "/how-it-works", "/impact", "/support", "/offline"];
const PUBLIC_PREFIXES = ["/schemes/"];

/* Explicit exclusion (defence in depth, wins over the allow-list). */
const EXCLUDED = [
  "/dashboard", "/documents", "/applications", "/profile", "/family", "/access", "/operator", "/admin",
  "/notifications", "/onboarding", "/my-schemes", "/apply", "/compare", "/benefits", "/roadmap", "/help",
  "/login", "/signup", "/verify", "/start", "/language", "/api", "/auth",
];

const isExcluded = (path) => EXCLUDED.some((p) => path === p || path.startsWith(p + "/"));
const isPublicPage = (path) => !isExcluded(path) && (PUBLIC_PAGES.includes(path) || PUBLIC_PREFIXES.some((p) => path.startsWith(p)));
const isStaticAsset = (path) =>
  path.startsWith("/_next/static/") || path.startsWith("/images/") || path === "/icon.svg" || path === "/icon-maskable.svg" || path === "/manifest.webmanifest";

/* Never store responses that ask not to be stored, set cookies, or are not plain 200s. */
function cacheable(res) {
  if (!res || res.status !== 200 || res.type === "opaque") return false;
  const cc = (res.headers.get("cache-control") || "").toLowerCase();
  if (cc.includes("no-store") || cc.includes("private")) return false;
  if (res.headers.get("set-cookie")) return false;
  return true;
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("saarthi-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/* The app can ask the worker to forget everything (e.g. "clear offline data"). */
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "saarthi:clear-caches") {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("saarthi-")).map((k) => caches.delete(k)))));
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.has("authorization") || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;

  if (isExcluded(path)) {
    // Never cache. Navigations that fail offline get the generic offline page (no user data inside it).
    if (req.mode === "navigate") event.respondWith(fetch(req).catch(() => caches.match("/offline")));
    return;
  }

  if (req.mode === "navigate") {
    if (!isPublicPage(path)) {
      event.respondWith(fetch(req).catch(() => caches.match("/offline")));
      return;
    }
    // network-first for public pages, cached copy when offline
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (cacheable(res)) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/offline"))),
    );
    return;
  }

  if (isStaticAsset(path)) {
    // stale-while-revalidate for public static assets
    event.respondWith(
      caches.open(VERSION).then((cache) =>
        cache.match(req).then((hit) => {
          const net = fetch(req).then((res) => { if (cacheable(res)) cache.put(req, res.clone()); return res; }).catch(() => hit);
          return hit || net;
        }),
      ),
    );
  }
});
