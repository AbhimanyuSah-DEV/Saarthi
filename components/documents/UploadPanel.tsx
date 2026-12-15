"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FolderOpen, Sparkles, UploadCloud } from "lucide-react";
import { Banner, Button, Card, DemoTag, PageSkeleton } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { useSession } from "@/store/session";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/lib/routes";
import { ACCEPT_ATTR, MAX_FILE_BYTES, getBatchLimit } from "@/lib/doc-limits";
import { currentVersion } from "@/store/documents";
import {
  discardItem, makeItem, processBatch, retryFile, reviewQueue, trackMissingOnce,
  type FileProgress, type PipelineOptions, type UploadItem,
} from "@/services/documents";
import { buildSampleFiles } from "@/services/doc-samples";
import { answerValue } from "@/lib/profile-fields";
import { useDocChecklist, useVault } from "./useVault";
import { ChecklistCaveat, ChecklistPanel } from "./ChecklistPanel";
import { FileQueue } from "./FileQueue";
import { CameraTray } from "./CameraTray";
import { DigiLockerCard } from "./DigiLockerCard";

const MAX_CAMERA_PAGES = 10;

export function UploadPanel() {
  const { t, locale } = useT();
  const easy = useSession((s) => s.uiMode) === "easy";
  const vault = useVault();
  const { items, schemes, progress } = useDocChecklist(vault.docs, vault.answers);
  const [rows, setRows] = useState<Record<string, FileProgress>>({});
  const [order, setOrder] = useState<string[]>([]);
  const [active, setActive] = useState(0);
  const [drag, setDrag] = useState(false);
  const [sampling, setSampling] = useState(false);
  const [pages, setPages] = useState<File[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const missingRequired = useMemo(() => items.filter((i) => i.state === "missing" && i.necessity === "required").map((i) => i.docType), [items]);

  const opts: PipelineOptions | null = useMemo(() => {
    if (!vault.ready || !vault.userId || !vault.subject) return null;
    return {
      ownerId: vault.userId, subjectId: vault.subject.id, missingHint: missingRequired,
      onProgress: (p: FileProgress) => {
        setRows((r) => ({ ...r, [p.itemId]: p }));
        setOrder((o) => (o.includes(p.itemId) ? o : [...o, p.itemId]));
      },
    };
  }, [vault.ready, vault.userId, vault.subject, missingRequired]);

  const start = useCallback(async (list: UploadItem[]) => {
    if (!opts || !list.length) return;
    setActive((n) => n + 1);
    try {
      const done = await processBatch(list, opts);
      const ok = done.filter((d) => d.state === "done").length;
      if (ok) toast({ tone: "success", text: t("documents.toast.added", { n: ok }) });
    } finally { setActive((n) => n - 1); }
  }, [opts, t]);

  const addFiles = useCallback((files: File[], source: "upload" | "demo" = "upload") => {
    if (files.length) void start(files.map((f) => makeItem([f], source)));
  }, [start]);

  const retry = useCallback(async (id: string) => {
    if (!opts) return;
    setActive((n) => n + 1);
    try { await retryFile(id, opts); } finally { setActive((n) => n - 1); }
  }, [opts]);

  const remove = (id: string) => { discardItem(id); setRows((r) => { const n = { ...r }; delete n[id]; return n; }); setOrder((o) => o.filter((x) => x !== id)); };

  const loadSamples = async () => {
    if (!vault.subject) return;
    setSampling(true);
    try {
      const a = vault.answers;
      const dob = answerValue(a, "dob"); const addr = answerValue(a, "address");
      const files = await buildSampleFiles({ name: vault.subject.displayName, dob: typeof dob === "string" ? dob : undefined, address: typeof addr === "string" ? addr : undefined }, locale);
      addFiles(files, "demo");
    } catch { toast({ tone: "error", text: t("documents.err.samples") }); } finally { setSampling(false); }
  };

  const addCameraPages = () => {
    if (pages.length) void start([makeItem(pages, "camera")]);
    setPages([]);
  };

  const subjectId = vault.subject?.id;
  const ready = vault.ready;
  useEffect(() => {
    // report missing required docs once per session (barrier analytics, taxonomy codes only)
    if (!ready || !subjectId) return;
    items.filter((i) => i.state === "missing" && i.necessity === "required").forEach((i) => trackMissingOnce(subjectId, i.docType, i.requirements[0]?.schemeId));
  }, [ready, subjectId, items]);

  if (!vault.ready || !vault.subject) return <PageSkeleton />;

  const list = order.map((id) => rows[id]).filter(Boolean);
  const pending = vault.docs.filter((d) => currentVersion(d).reviewStatus === "pending");
  const first = reviewQueue(vault.subject.id)[0];
  const busy = active > 0;

  return (
    <div className="space-y-6">
      <ChecklistPanel items={items} schemes={schemes} progress={progress} />
      <ChecklistCaveat />

      <Card aria-labelledby="doc-upload-h">
        <h2 id="doc-upload-h" className="text-xl font-bold text-forest md:text-2xl">{t("documents.upload.zoneTitle")}</h2>
        <p className="mt-1 text-muted">{t("documents.upload.zoneSub")}</p>

        <div
          role="group" aria-label={t("documents.upload.zoneLabel")}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(Array.from(e.dataTransfer.files)); }}
          className={cn("mt-4 flex flex-col items-center gap-3 rounded-panel border-2 border-dashed p-6 text-center transition-colors md:p-10", drag ? "border-brand bg-peach" : "border-[#e2c9b1] bg-[#FFF8F2]", easy && "py-12")}
        >
          <span className="grid size-14 place-items-center rounded-full bg-peach text-brand-strong"><UploadCloud className="size-7" aria-hidden /></span>
          <p className={cn("font-semibold", easy ? "text-xl" : "text-lg")}>{t("documents.upload.drop")}</p>
          <p className="text-sm text-muted">{t("documents.upload.formats", { mb: MAX_FILE_BYTES / 1048576, n: getBatchLimit() })}</p>
          <input ref={inputRef} type="file" multiple accept={ACCEPT_ATTR} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; addFiles(f); }} />
          <div className="flex flex-wrap justify-center gap-3">
            <Button size={easy ? "lg" : "md"} icon={<FolderOpen className="size-5" aria-hidden />} onClick={() => inputRef.current?.click()}>{t("documents.upload.browse")}</Button>
            <Button size={easy ? "lg" : "md"} variant="secondary" loading={sampling} icon={<Sparkles className="size-5" aria-hidden />} onClick={() => void loadSamples()}>
              {t("documents.upload.sample")}
            </Button>
          </div>
          <p className="flex items-center gap-2 text-xs text-muted"><DemoTag />{t("documents.upload.sampleNote")}</p>
        </div>

        <div className="mt-4 space-y-4">
          <CameraTray pages={pages} maxPages={MAX_CAMERA_PAGES} disabled={!opts}
            onAdd={(f) => setPages((p) => [...p, ...f].slice(0, MAX_CAMERA_PAGES))} onRemove={(i) => setPages((p) => p.filter((_, k) => k !== i))}
            onClear={() => setPages([])} onUse={addCameraPages} />
          <DigiLockerCard />
        </div>
        <p className="mt-4 text-sm text-muted">{t("documents.upload.privacy")}</p>
      </Card>

      {list.length > 0 && (
        <section aria-labelledby="doc-queue-h" className="space-y-3">
          <h2 id="doc-queue-h" className="text-xl font-bold text-forest">{t("documents.queue.title")}</h2>
          <Banner tone="info">{t("documents.queue.demoDrop")}</Banner>
          <FileQueue rows={list} onRetry={(id) => void retry(id)} onRemove={remove} />
        </section>
      )}

      <div className="sticky bottom-16 z-10 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white/95 p-4 shadow-card backdrop-blur md:bottom-4">
        <Button variant="ghost" href={ROUTES.dashboard}>{t("documents.upload.skip")}</Button>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" href={ROUTES.documents}>{t("documents.upload.toVault")}</Button>
          {pending.length > 0 && first && !busy && (
            <Button href={`/documents/${first.id}?review=queue`}>{t("documents.upload.review", { n: pending.length })}</Button>
          )}
        </div>
      </div>
    </div>
  );
}
