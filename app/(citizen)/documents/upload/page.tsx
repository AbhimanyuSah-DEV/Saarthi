"use client";
import { useT } from "@/lib/i18n/useT";
import { UploadPanel } from "@/components/documents/UploadPanel";
import { useDocumentsPageHelp } from "@/components/documents/pageHelp";
import { SubjectBanner } from "@/components/documents/SubjectBanner";

export default function DocumentsUploadPage() {
  const { t } = useT();
  useDocumentsPageHelp();
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header>
        <h1 className="text-3xl font-bold text-forest md:text-4xl">{t("documents.upload.title")}</h1>
        <p className="mt-2 max-w-2xl text-lg text-muted">{t("documents.upload.sub")}</p>
      </header>
      <SubjectBanner />
      <UploadPanel />
    </div>
  );
}
