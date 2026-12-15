/**
 * Least-privilege role matrix (PRD 4.11 / 4.12). Demo accounts only: changes made in the admin UI are SIMULATED
 * (stored for the demo, never applied to authorisation). Rows marked `locked` are product rules and cannot be toggled.
 */
export type MatrixRole = "citizen" | "family" | "operator" | "officer" | "admin";
export const MATRIX_ROLES: MatrixRole[] = ["citizen", "family", "operator", "officer", "admin"];

export type PermissionId =
  | "own_data" | "confirm_submit" | "delegated_profile" | "delegated_docs" | "delegated_draft" | "delegated_status"
  | "queue_review" | "scheme_edit" | "scheme_publish" | "templates_edit" | "audit_view" | "analytics_view" | "export_aggregated" | "roles_view"
  | "approve_on_behalf" | "browse_all_citizens" | "real_decisions";

export interface PermissionDef { id: PermissionId; locked: boolean; group: "citizen" | "delegated" | "staff" | "never" }
export const PERMISSIONS: PermissionDef[] = [
  { id: "own_data", locked: false, group: "citizen" },
  { id: "confirm_submit", locked: true, group: "citizen" },
  { id: "delegated_profile", locked: false, group: "delegated" },
  { id: "delegated_docs", locked: false, group: "delegated" },
  { id: "delegated_draft", locked: false, group: "delegated" },
  { id: "delegated_status", locked: false, group: "delegated" },
  { id: "queue_review", locked: false, group: "staff" },
  { id: "scheme_edit", locked: false, group: "staff" },
  { id: "scheme_publish", locked: false, group: "staff" },
  { id: "templates_edit", locked: false, group: "staff" },
  { id: "audit_view", locked: false, group: "staff" },
  { id: "analytics_view", locked: false, group: "staff" },
  { id: "export_aggregated", locked: false, group: "staff" },
  { id: "roles_view", locked: false, group: "staff" },
  { id: "approve_on_behalf", locked: true, group: "never" },
  { id: "browse_all_citizens", locked: true, group: "never" },
  { id: "real_decisions", locked: true, group: "never" },
];

/** Default grants. `delegated_*` apply only while a citizen's consent grant is accepted, unexpired and not revoked. */
export const DEFAULT_MATRIX: Record<PermissionId, MatrixRole[]> = {
  own_data: ["citizen"],
  confirm_submit: ["citizen"],
  delegated_profile: ["family", "operator"],
  delegated_docs: ["family", "operator"],
  delegated_draft: ["operator"],
  delegated_status: ["family", "operator"],
  queue_review: ["officer", "admin"],
  scheme_edit: ["admin"],
  scheme_publish: ["admin"],
  templates_edit: ["admin"],
  audit_view: ["admin"],
  analytics_view: ["admin"],
  export_aggregated: ["admin"],
  roles_view: ["admin"],
  approve_on_behalf: [],
  browse_all_citizens: [],
  real_decisions: [],
};

export const matrixKey = (role: MatrixRole, perm: PermissionId) => `${role}:${perm}`;

export function isGranted(role: MatrixRole, perm: PermissionId, overrides: Record<string, boolean>): boolean {
  const def = PERMISSIONS.find((p) => p.id === perm);
  const base = DEFAULT_MATRIX[perm].includes(role);
  if (!def || def.locked) return base;
  const o = overrides[matrixKey(role, perm)];
  return o === undefined ? base : o;
}
