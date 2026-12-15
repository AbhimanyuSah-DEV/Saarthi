import { getLocalDb } from "@/server/db/local-sqlite";
import { ensureRuntimeSeeded, resetDemoWorkspace } from "@/server/db/seed-runtime";
import { SCHEMES } from "@/data/schemes.seed";

async function main() {
  const forceReset = process.argv.includes("--reset");
  const db = getLocalDb();
  if (forceReset) {
    resetDemoWorkspace();
  } else {
    ensureRuntimeSeeded();
  }

  const users = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE account_status != 'deleted'").get();
  const profiles = db.prepare("SELECT COUNT(*) AS cnt FROM subject_profiles WHERE deleted_at IS NULL").get();
  const docs = db.prepare("SELECT COUNT(*) AS cnt FROM documents WHERE deleted_at IS NULL").get();
  const apps = db.prepare("SELECT COUNT(*) AS cnt FROM applications WHERE deleted_at IS NULL").get();
  const schemesDb = db.prepare("SELECT COUNT(*) AS cnt FROM schemes_store").get();
  const sandboxApps = db.prepare("SELECT COUNT(*) AS cnt FROM sandbox_applications").get();

  console.log(
    JSON.stringify(
      {
        status: "ok",
        mode: forceReset ? "reset_and_seeded" : "seeded",
        catalogueSchemes: SCHEMES.length,
        dbCounts: {
          schemes: Number(schemesDb?.cnt ?? 0),
          users: Number(users?.cnt ?? 0),
          profiles: Number(profiles?.cnt ?? 0),
          documents: Number(docs?.cnt ?? 0),
          applications: Number(apps?.cnt ?? 0),
          sandboxApplications: Number(sandboxApps?.cnt ?? 0),
        },
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
