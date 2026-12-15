import type { DocStatus, DocType, DocumentVersion, VaultDocument } from "@/lib/types";

export function rowToVaultDocument(r: Record<string, unknown>, metadataOnly = false): VaultDocument {
  const versions = JSON.parse(String(r.versions_json || "[]")) as DocumentVersion[];
  return {
    id: String(r.id),
    ownerId: String(r.owner_id),
    type: String(r.doc_type) as DocType,
    status: String(r.status) as DocStatus,
    expiresAt: r.expires_at ? String(r.expires_at) : null,
    currentVersionId: String(r.current_version_id),
    source: String(r.source) as VaultDocument["source"],
    createdAt: String(r.created_at),
    versions: metadataOnly
      ? versions.map((v) => ({ ...v, extraction: [], issues: v.issues }))
      : versions,
  };
}
