"use client";
import { VaultView } from "@/components/documents/VaultView";
import { useDocumentsPageHelp } from "@/components/documents/pageHelp";

export default function DocumentsPage() {
  useDocumentsPageHelp();
  return <VaultView />;
}
