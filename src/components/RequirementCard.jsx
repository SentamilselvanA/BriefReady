import { useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Pencil,
  Trash2,
  MapPin,
  Check,
  X,
} from 'lucide-react';
import { STATUS_CONFIG, ORIGIN_LABELS } from './statusStyles.js';

export default function RequirementCard({
  item,
  isActive,
  onSelect,
  onUpdate,
  onDelete,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftValue, setDraftValue] = useState(item.value);
  const [draftStatus, setDraftStatus] = useState(item.status);
  const [draftQuote, setDraftQuote] = useState(item.quote || '');
  const [draftExplanation, setDraftExplanation] = useState(item.explanation || '');

  const statusMeta = STATUS_CONFIG[item.status] || STATUS_CONFIG.UNCLEAR;
  const StatusIcon = statusMeta.icon;
  const hasEvidenceCoords =
    typeof item.start === 'number' && typeof item.end === 'number' && item.quote;

  const handleSave = (e) => {
    e.preventDefault();
    if (!draftValue.trim()) return;
    onUpdate(item.id, {
      value: draftValue.trim(),
      status: draftStatus,
      quote: draftQuote.trim() || null,
      explanation: draftExplanation.trim(),
      origin: 'user',
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setDraftValue(item.value);
    setDraftStatus(item.status);
    setDraftQuote(item.quote || '');
    setDraftExplanation(item.explanation || '');
    setIsEditing(false);
  };

  return (
    <article
      className={`soft-card rounded-2xl border border-slate-200/80 bg-white p-5 transition dark:border-slate-800 dark:bg-slate-900 ${statusMeta.cardBorderClass} ${
        isActive ? 'ring-2 ring-fuchsia-500' : 'hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      {isEditing ? (
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`edit-val-${item.id}`}
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Requirement Summary
              </label>
              <input
                id={`edit-val-${item.id}`}
                type="text"
                value={draftValue}
                onChange={(e) => setDraftValue(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-fuchsia-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor={`edit-status-${item.id}`}
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Classification
              </label>
              <select
                id={`edit-status-${item.id}`}
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-fuchsia-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="CONFIRMED">CONFIRMED</option>
                <option value="UNCLEAR">UNCLEAR</option>
                <option value="MISSING">MISSING</option>
                <option value="EXCLUDED">EXCLUDED</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor={`edit-quote-${item.id}`}
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Evidence Quote (must match original request if Confirmed)
            </label>
            <input
              id={`edit-quote-${item.id}`}
              type="text"
              value={draftQuote}
              onChange={(e) => setDraftQuote(e.target.value)}
              placeholder="Exact quote from client message"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-fuchsia-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor={`edit-exp-${item.id}`}
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Notes / Explanation
            </label>
            <textarea
              id={`edit-exp-${item.id}`}
              rows={2}
              value={draftExplanation}
              onChange={(e) => setDraftExplanation(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-fuchsia-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="brand-cta inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Save Changes
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
              >
                <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {statusMeta.label}
              </span>

              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {item.type}
              </span>

              {item.status === 'CONFIRMED' && item.verified && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100/70 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Truth Guard Verified
                </span>
              )}

              {item.status === 'EXCLUDED' && item.verified && (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-800 dark:bg-slate-700 dark:text-slate-200">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Exclusion Verified
                </span>
              )}

              {item.needsReview && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950/70 dark:text-amber-200">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  Needs Human Review
                </span>
              )}

              {item.truthGuardFailed && (
                <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  Downgraded by Truth Guard
                </span>
              )}

              <span className="text-xs text-slate-500 dark:text-slate-400">
                • {ORIGIN_LABELS[item.origin] || 'Auto-extracted'}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                aria-label={`Edit ${item.value}`}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                aria-label={`Delete ${item.value}`}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <h3 className="mt-2.5 text-base font-bold text-slate-900 dark:text-white">
            {item.value}
          </h3>

          {item.explanation && (
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {item.explanation}
            </p>
          )}

          {item.secondPassFlag && (
            <p className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-300">
              Second-pass flag: {item.secondPassFlag}
            </p>
          )}

          {item.origin === 'reply-loop' && item.replyQuote && (
            <div className="mt-3 rounded-lg border border-cyan-200 bg-cyan-50/70 px-2.5 py-1.5 text-xs text-cyan-900 dark:border-cyan-800 dark:bg-cyan-950/40 dark:text-cyan-200">
              <span className="font-semibold">Verified against client reply:</span>{' '}
              &ldquo;{item.replyQuote}&rdquo;
            </div>
          )}

          {item.quote ? (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => hasEvidenceCoords && onSelect(item.id)}
                disabled={!hasEvidenceCoords}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 ${
                  hasEvidenceCoords
                    ? 'border-fuchsia-200 bg-fuchsia-50/70 text-fuchsia-900 hover:bg-fuchsia-100 dark:border-fuchsia-800 dark:bg-fuchsia-950/50 dark:text-fuchsia-200 dark:hover:bg-fuchsia-900/60'
                    : 'cursor-default border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Evidence: &ldquo;{item.quote}&rdquo;
                  {hasEvidenceCoords ? ` (chars ${item.start}–${item.end})` : ''}
                </span>
              </button>
              {item.evidenceSentence && item.evidenceSentence !== item.quote && (
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Context: &ldquo;{item.evidenceSentence}&rdquo;
                </p>
              )}
            </div>
          ) : (
            <p className="mt-2.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
              Status: To be confirmed (absent from client message)
            </p>
          )}
        </div>
      )}
    </article>
  );
}
