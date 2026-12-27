import { TOTAL_MUSHAF_PAGES } from '../../data/surahs';
import { AssessmentRecord } from '../../types';

interface MushafBarProps {
  pagesMemorized: number;
  label?: string;
  compact?: boolean;
}

/**
 * Strictly tracks NEW memorization (Hifz) against the standard 604-page Madani Mushaf.
 * Never combined with Muraja'ah revision counts.
 */
export function MushafProgressBar({ pagesMemorized, label, compact = false }: MushafBarProps) {
  const pct = Math.min(100, Math.round((pagesMemorized / TOTAL_MUSHAF_PAGES) * 1000) / 10);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-xs font-medium text-slate-600">
          {label ?? 'New Memorization vs. 604-Page Mushaf'}
        </span>
        <span className="text-xs font-mono tabular-nums text-royal-800 font-medium whitespace-nowrap">
          {pagesMemorized} / {TOTAL_MUSHAF_PAGES} pages ({pct}%)
        </span>
      </div>
      <div className={`mt-2 w-full bg-royal-100 rounded-full overflow-hidden ${compact ? 'h-2' : 'h-3'}`}>
        <div
          className="h-full bg-royal-800 rounded-full transition-all duration-300"
          style={{ width: `${Math.max(pct, pagesMemorized > 0 ? 1.5 : 0)}%` }}
        />
      </div>
      {!compact && (
        <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
          <span>Page 1 (Al-Fatihah)</span>
          <span>Page 302 (Mid-Mushaf)</span>
          <span>Page 604 (An-Nas)</span>
        </div>
      )}
    </div>
  );
}

/** Clean inline SVG bar chart for assessment score history */
export function AssessmentBarChart({ assessments }: { assessments: AssessmentRecord[] }) {
  if (assessments.length === 0) return null;
  const ordered = [...assessments].reverse().slice(-6);
  const maxVal = 100;

  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[360px] flex items-end justify-between gap-4 h-44 pt-4 pb-2 border-b border-slate-200 px-2">
        {ordered.map((item) => {
          const heightPct = Math.max(8, Math.round((item.overallScore / maxVal) * 100));
          return (
            <div key={item.id} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
              <span className="text-xs font-mono font-medium tabular-nums text-royal-900">
                {item.overallScore}%
              </span>
              <div className="w-full max-w-[44px] bg-royal-100 rounded-t h-28 flex items-end overflow-hidden">
                <div
                  className="w-full bg-royal-800 rounded-t transition-all duration-300"
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span className="text-[11px] text-slate-500 text-center truncate w-full max-w-[90px]">
                {item.date.slice(5)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface HorizontalComparisonBarProps {
  label: string;
  value: number;
  maxValue?: number;
  colorClass?: string;
}

export function ScoreMeterRow({
  label,
  value,
  maxValue = 100,
  colorClass = 'bg-royal-800',
}: HorizontalComparisonBarProps) {
  const pct = Math.min(100, Math.round((value / maxValue) * 100));
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-slate-600 w-36 shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-mono tabular-nums font-medium text-[#0F1E36] w-10 text-right shrink-0">
        {value}%
      </span>
    </div>
  );
}
