"use client";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import { PageSkeleton } from "@/components/ui/Feedback";
import { AccessDenied } from "./AccessDenied";
import type { Role } from "@/lib/types";

/**
 * Route guard. Unauthenticated -> /login?next=<current path> (deep links resume after login).
 * Wrong role -> safe AccessDenied. NOTE: client-side guard for the mock phase; the real backend
 * enforces role/grant checks server-side (RLS) on every request.
 */
export function AuthGuard({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (hydrated && !user) {
      const qs = typeof window !== "undefined" ? window.location.search : "";
      router.replace(`/login?next=${encodeURIComponent(pathname + qs)}`);
    }
  }, [hydrated, user, router, pathname]);
  if (!hydrated || !user) return <div className="mx-auto max-w-5xl p-6"><PageSkeleton /></div>;
  if (!roles.includes(user.role)) return <AccessDenied />;
  return <>{children}</>;
}
