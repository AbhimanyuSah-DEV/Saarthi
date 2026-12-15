import type { LocalText } from "../types";

/**
 * Page-level suggested questions for the assistant (PDF §12). Pages register their suggestions;
 * the assistant overlay reads the best (longest) matching `routePrefix` for the current route.
 * Module-level registry: registrations are idempotent per prefix.
 */
export interface PageHelp { routePrefix: string; suggestions: LocalText[] }
const registry = new Map<string, PageHelp>();

export function registerPageHelp(h: PageHelp): void { registry.set(h.routePrefix, h); }

export function getPageHelp(pathname: string): PageHelp | null {
  let best: PageHelp | null = null;
  for (const h of registry.values()) {
    if (pathname === h.routePrefix || pathname.startsWith(h.routePrefix.endsWith("/") ? h.routePrefix : h.routePrefix + "/") || pathname.startsWith(h.routePrefix)) {
      if (!best || h.routePrefix.length > best.routePrefix.length) best = h;
    }
  }
  return best;
}
