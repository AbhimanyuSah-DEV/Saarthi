import { getSystemReadiness } from "@/lib/env";
import { ok } from "@/server/http";
import { govProvider } from "@/server/gov/sandbox-provider";
import { ensureRuntimeSeeded } from "@/server/db/seed-runtime";

export async function GET() {
  ensureRuntimeSeeded();
  const readiness = getSystemReadiness();
  const schemes = await govProvider.fetchSchemes();
  return ok({
    status: "ready",
    readiness,
    catalogue: {
      totalSchemes: schemes.length,
      publishedOrUnverified: schemes.filter((s) => s.publication !== "expired" && s.publication !== "retired").length,
    },
    timestamp: new Date().toISOString(),
  });
}
