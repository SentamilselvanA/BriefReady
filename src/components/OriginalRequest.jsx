import { useEffect, useRef } from 'react';
import { FileSearch } from 'lucide-react';
import { buildHighlightedSegments } from '../utils/textUtils.js';
import { STATUS_CONFIG } from './statusStyles.js';

export default function OriginalRequest({
  originalText,
  requirements,
  activeItemId,
  onSelectItem,
}) {
  const activeSpanRef = useRef(null);

  useEffect(() => {
    if (activeItemId && activeSpanRef.current) {
      activeSpanRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [activeItemId]);

  const evidenceItems = requirements.filter(
    (r) =>
      (r.status === 'CONFIRMED' || r.status === 'UNCLEAR' || r.status === 'EXCLUDED') &&
      typeof r.start === 'number' &&
      typeof r.end === 'number'
  );

  const segments = buildHighlightedSegments(originalText, evidenceItems, activeItemId);

  return (
    <div className="soft-card rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-950/60 dark:text-fuchsia-300">
            <FileSearch className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
            Original Client Request (Verbatim)
          </h2>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            Confirmed Evidence
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            Unclear Phrase
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
            Explicitly Excluded
          </span>
        </div>
      </div>

      <div
        className="mt-4 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200/70 bg-[#fafafa] p-4 text-[15px] leading-7 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
        aria-label="Original client request with clickable evidence highlights"
      >
        {segments.map((seg, idx) => {
          if (seg.kind === 'plain') {
            return <span key={`plain-${idx}`}>{seg.text}</span>;
          }

          const isActive = seg.item.id === activeItemId;
          const style = STATUS_CONFIG[seg.item.status] || STATUS_CONFIG.UNCLEAR;

          return (
            <button
              key={`hl-${seg.item.id}-${idx}`}
              ref={isActive ? activeSpanRef : null}
              type="button"
              onClick={() => onSelectItem(seg.item.id)}
              title={`${seg.item.status}: ${seg.item.value}`}
              className={`inline rounded px-1 py-0.5 font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 ${style.highlightClass} ${
                isActive ? 'evidence-pulse ring-2 ring-fuchsia-600 dark:ring-fuchsia-400' : ''
              }`}
            >
              {seg.text}
            </button>
          );
        })}
      </div>

      <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
        Click any requirement card or highlighted phrase above to inspect its exact supporting evidence.
      </p>
    </div>
  );
}
