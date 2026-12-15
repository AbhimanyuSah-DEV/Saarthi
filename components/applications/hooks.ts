"use client";
import { useSyncExternalStore } from "react";
import { getScheme } from "@/data/schemes.seed";
import { getFormSchema } from "@/data/form-schemas";
import { useApplications, currentAppVersion } from "@/store/applications";
import { useSession } from "@/store/session";

/** The application (owned by the signed-in citizen) + its scheme, schema and current version. */
export function useApplicationCtx(id: string) {
  const user = useSession((s) => s.user);
  const app = useApplications((s) => s.apps.find((a) => a.id === id));
  const owned = !!app && !!user && app.ownerId === user.id;
  const scheme = owned ? getScheme(app.schemeId) : undefined;
  const schema = scheme ? getFormSchema(scheme.templateId) : null;
  const version = owned ? currentAppVersion(app) : null;
  return { app: owned ? app : undefined, scheme, schema, version, user };
}

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb); window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};
export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}
