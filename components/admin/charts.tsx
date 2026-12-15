"use client";
import { useId, type ReactNode } from "react";
import { CartesianGrid, Cell as RCell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useT } from "@/lib/i18n/useT";
import type { Cell } from "@/services/analytics";
import { cn } from "@/lib/utils";

/** Restrained categorical palette (brand ramps): forest, orange, blue, warm grey, muted red. Identity is also carried by text labels. */
export const CHART_COLORS = ["#165B38", "#C94A08", "#1F4E8C", "#8A948E", "#A82D24", "#B58A00"];

export interface DonutDatum { key: string; label: string; value: number; color?: string }

/** Status donut. Centre shows the total; the legend below is the accessible text equivalent (label + count + share). */
export function StatusDonut({ data, centreLabel, ariaLabel }: { data: DonutDatum[]; centreLabel: string; ariaLabel: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const shown = data.filter((d) => d.value > 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative size-44 shrink-0" role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={shown.length ? shown : [{ key: "none", label: "", value: 1 }]} dataKey="value" nameKey="label" innerRadius={56} outerRadius={80} paddingAngle={shown.length > 1 ? 2 : 0} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
              {(shown.length ? shown : [{ key: "none", color: "#EFE9E1" } as DonutDatum]).map((d, i) => <RCell key={d.key} fill={d.color ?? CHART_COLORS[i % CHART_COLORS.length]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="text-2xl font-extrabold leading-none">{total}</p><p className="mt-1 text-xs text-muted">{centreLabel}</p></div>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.key} className="flex items-center gap-2">
            <span className="size-3 shrink-0 rounded-sm" style={{ background: d.color ?? CHART_COLORS[i % CHART_COLORS.length] }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{d.label}</span>
            <span className="font-semibold tabular-nums">{d.value}</span>
            <span className="w-10 text-right text-xs text-muted tabular-nums">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface BarRow { key: string; label: ReactNode; cell: Cell; note?: ReactNode }
/**
 * Horizontal bars with the value always printed (suppressed cells print "<k" and draw a hatched stub).
 * Bars are HTML, so the chart is its own accessible table (list of label + value).
 */
export function HBars({ rows, ariaLabel, color = CHART_COLORS[0], max }: { rows: BarRow[]; ariaLabel: string; color?: string; max?: number }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.cell.count ?? 0));
  return (
    <ul aria-label={ariaLabel} className="space-y-2">
      {rows.map((r) => {
        const pct = r.cell.count === null ? 6 : Math.max(2, Math.round((r.cell.count / top) * 100));
        return (
          <li key={r.key} className="grid grid-cols-[minmax(6rem,34%)_1fr_auto] items-center gap-3 text-sm">
            <span className="min-w-0 break-words leading-tight">{r.label}{r.note && <span className="block text-xs text-muted">{r.note}</span>}</span>
            <span className="h-3.5 overflow-hidden rounded-full bg-[#F1EFEA]" aria-hidden>
              <span
                className={cn("block h-full rounded-full", r.cell.suppressed && "opacity-60")}
                style={{ width: `${pct}%`, background: r.cell.suppressed ? `repeating-linear-gradient(45deg, ${color}, ${color} 3px, #fff 3px, #fff 6px)` : color }}
              />
            </span>
            <span className="min-w-10 text-right font-semibold tabular-nums">{r.cell.display}</span>
          </li>
        );
      })}
    </ul>
  );
}

export interface TrendRow { label: string; series: Record<string, Cell> }
/** Trend lines. Suppressed points are gaps (never drawn as small numbers); the tooltip says "<k". A data table is provided underneath. */
export function TrendLines({ rows, series, ariaLabel }: { rows: TrendRow[]; series: { key: string; label: string; color: string }[]; ariaLabel: string }) {
  const { t } = useT();
  const tableId = useId();
  const data = rows.map((r) => {
    const o: Record<string, string | number | null> = { label: r.label };
    for (const s of series) { o[s.key] = r.series[s.key]?.count ?? null; o[`${s.key}__d`] = r.series[s.key]?.display ?? ""; }
    return o;
  });
  return (
    <div>
      <div className="h-64 w-full" role="img" aria-label={ariaLabel} aria-describedby={tableId}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid stroke="#EFE9E1" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#59665F" }} tickLine={false} axisLine={{ stroke: "#E7E5E0" }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#59665F" }} tickLine={false} axisLine={false} width={40} />
            <Tooltip
              content={({ active, label, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as Record<string, string | number | null>;
                return (
                  <div className="rounded-lg border border-line bg-white p-2.5 text-xs shadow-pop">
                    <p className="mb-1 font-semibold">{String(label)}</p>
                    {series.map((s) => <p key={s.key} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: s.color }} aria-hidden />{s.label}: <b>{String(row[`${s.key}__d`])}</b></p>)}
                  </div>
                );
              }}
            />
            <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
            {series.map((s) => (
              <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} dot={{ r: 3, strokeWidth: 2, stroke: "#fff", fill: s.color }} connectNulls={false} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="min-h-10 cursor-pointer py-2 font-semibold text-brand-strong">{t("admin.chart.table")}</summary>
        <div id={tableId} className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left text-xs">
            <thead><tr className="border-b border-line text-muted"><th className="py-1.5 pr-3 font-semibold">{t("admin.chart.week")}</th>{series.map((s) => <th key={s.key} className="py-1.5 pr-3 font-semibold">{s.label}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.label} className="border-b border-line/60"><td className="py-1.5 pr-3">{r.label}</td>{series.map((s) => <td key={s.key} className="py-1.5 pr-3 tabular-nums">{r.series[s.key]?.display}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
