import type { DocRequirement, DocType, LocalText, Scheme, VaultDocument } from "../types";

/**
 * Consolidated, de-duplicated document checklist across schemes (PDF §08).
 * Document readiness is SEPARATE from substantive eligibility.
 */
export interface ChecklistRequirementRef {
  schemeId: string;
  requirementId: string;
  necessity: DocRequirement["necessity"];
  reason: LocalText;
  conditionText?: LocalText;
}
export interface ChecklistItem {
  docType: DocType;
  /** strongest necessity across schemes: required > conditional > optional */
  necessity: DocRequirement["necessity"];
  requirements: ChecklistRequirementRef[];
  alternatives: DocType[];
  /** vault state */
  state: "present" | "needs_attention" | "expired" | "missing";
  /** vault document satisfying it (directly or via an alternative type) */
  satisfiedBy: VaultDocument | null;
  viaAlternative: boolean;
}

const rank = { required: 3, conditional: 2, optional: 1 } as const;

export function buildChecklist(schemes: Scheme[], vault: VaultDocument[]): ChecklistItem[] {
  const map = new Map<DocType, ChecklistItem>();
  for (const s of schemes) {
    for (const r of s.documents) {
      let item = map.get(r.docType);
      if (!item) {
        item = { docType: r.docType, necessity: r.necessity, requirements: [], alternatives: [], state: "missing", satisfiedBy: null, viaAlternative: false };
        map.set(r.docType, item);
      }
      if (rank[r.necessity] > rank[item.necessity]) item.necessity = r.necessity;
      item.requirements.push({ schemeId: s.id, requirementId: r.id, necessity: r.necessity, reason: r.reason, conditionText: r.conditionText });
      for (const alt of r.alternatives) if (!item.alternatives.includes(alt)) item.alternatives.push(alt);
    }
  }
  const items = [...map.values()];
  for (const item of items) {
    const direct = vault.find((d) => d.type === item.docType);
    const alt = direct ? undefined : vault.find((d) => item.alternatives.includes(d.type));
    const hit = direct ?? alt ?? null;
    item.satisfiedBy = hit;
    item.viaAlternative = !direct && !!alt;
    item.state = !hit ? "missing" : hit.status === "expired" ? "expired" : hit.status === "needs_attention" ? "needs_attention" : "present";
  }
  return items.sort((a, b) => rank[b.necessity] - rank[a.necessity] || a.docType.localeCompare(b.docType));
}

export function checklistProgress(items: ChecklistItem[]) {
  const req = items.filter((i) => i.necessity === "required");
  const ok = req.filter((i) => i.state === "present").length;
  return { required: req.length, ready: ok, uploadedAny: items.filter((i) => i.satisfiedBy).length, total: items.length };
}
