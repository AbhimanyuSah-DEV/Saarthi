"use client";
import { Card } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { SubjectProfile } from "@/lib/types";
import { SECTIONS, sectionLabel, statusOf, visibleQuestions, type SectionId } from "@/data/questions";
import { SummaryRow } from "./SummaryRow";

const SHOWN: SectionId[] = ["personal", "family", "income", "life"];

/** Editable profile summary grouped by section (used by the onboarding review step and /profile). */
export function ProfileSummary({ subject, editable = true }: { subject: SubjectProfile; editable?: boolean }) {
  const { tx, t } = useT();
  const visible = visibleQuestions(subject.answers);
  return (
    <div className="space-y-4">
      {SECTIONS.filter((s) => SHOWN.includes(s.id)).map((s) => {
        const qs = visible.filter((x) => x.section === s.id);
        if (qs.length === 0) return null;
        const handled = qs.filter((x) => statusOf(x, subject.answers) !== "unanswered").length;
        return (
          <Card key={s.id} aria-labelledby={`sum-${s.id}`} className="p-4 md:p-6">
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <h2 id={`sum-${s.id}`} className="text-lg font-bold md:text-xl">{tx(sectionLabel(s.id))}</h2>
              <span className="text-sm text-muted">{t("onboarding.sectionCount", { done: handled, total: qs.length })}</span>
            </div>
            <ul className="divide-y divide-line">
              {qs.map((x) => <SummaryRow key={x.id} q={x} subjectId={subject.id} answers={subject.answers} editable={editable} />)}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
