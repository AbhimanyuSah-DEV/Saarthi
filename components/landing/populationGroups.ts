import { SCHEMES } from "@/data/schemes.seed";
import type { Scheme } from "@/lib/types";

export interface PopulationGroup { id: "seniors" | "farmers" | "students" | "women" | "disability" | "workers"; labelKey: string; count: number; schemeIds: string[]; image?: string }

const tag = (s: Scheme, ...tags: string[]) => tags.some((t) => s.tags.includes(t));
/** Group membership is computed from the real catalogue (category + tags), never hard-coded counts. */
const MATCH: Record<PopulationGroup["id"], (s: Scheme) => boolean> = {
  seniors: (s) => tag(s, "senior", "retirement"),
  farmers: (s) => s.category === "farming" || s.category === "housing" || s.id === "mgnrega",
  students: (s) => s.category === "education",
  women: (s) => s.category === "women-child" || tag(s, "widow"),
  disability: (s) => s.category === "disability",
  workers: (s) => s.category === "employment" || tag(s, "unorganised"),
};
const LABEL: Record<PopulationGroup["id"], string> = {
  seniors: "landing.pop.seniors", farmers: "landing.pop.farmers", students: "landing.pop.students",
  women: "landing.pop.women", disability: "landing.pop.disability", workers: "landing.pop.workers",
};

export function populationGroups(schemes: Scheme[] = SCHEMES): PopulationGroup[] {
  return (Object.keys(MATCH) as PopulationGroup["id"][]).map((id) => {
    const ids = schemes.filter(MATCH[id]).map((s) => s.id);
    return { id, labelKey: LABEL[id], count: ids.length, schemeIds: ids };
  });
}
