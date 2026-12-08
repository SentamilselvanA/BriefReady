import { useState } from 'react';
import { RefreshCw, History, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function ReplyLoop({
  originalRequest,
  changeHistory,
  lastReplySummary,
  onProcessReply,
  isReplying = false,
}) {
  const [replyText, setReplyText] = useState('');
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isReplying) return;
    if (!replyText.trim()) {
      setError('Paste the client’s reply before processing.');
      return;
    }
    setError(null);
    try {
      await onProcessReply(replyText);
      setReplyText('');
    } catch {
      setError('Could not process this reply. Please check it and try again.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="soft-card rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <RefreshCw className="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-400" aria-hidden="true" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Client Reply Loop
          </h3>
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Paste the client&apos;s answers below. Resolved items will update automatically while preserving your original request and previously confirmed items. Ambiguous replies stay Unclear.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label htmlFor="client-reply-input" className="sr-only">
            Paste client reply
          </label>
          <textarea
            id="client-reply-input"
            rows={4}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder='Example: "It needs 5 pages with a contact form and Stripe checkout. Budget is $3,000, launch by October 20. We will provide all photos and copy."'
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          {error && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Original message preserved ({originalRequest.length} chars)
            </span>
            <button
              type="submit"
              disabled={isReplying}
              className="brand-cta inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${isReplying ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {isReplying ? 'Processing Reply...' : 'Process Client Reply'}
            </button>
          </div>
        </form>

        {lastReplySummary && (
          <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
              Latest Reply Processing Result
            </p>
            {lastReplySummary.updates.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-emerald-800 dark:text-emerald-300">
                {lastReplySummary.updates.map((u) => (
                  <li key={u.id} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>{u.field}</strong>: {u.previousStatus} → {u.newStatus} (Evidence: &ldquo;{u.replyQuote}&rdquo;)
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                No unresolved items could be definitively confirmed from this reply.
              </p>
            )}

            {lastReplySummary.ambiguousNotes.length > 0 && (
              <ul className="mt-2 space-y-1.5 text-xs text-amber-800 dark:text-amber-300">
                {lastReplySummary.ambiguousNotes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>{note.field}</strong>: {note.reason} (&ldquo;{note.replyQuote}&rdquo;)
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
          <History className="h-4 w-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Change History ({changeHistory.length})
          </h4>
        </div>

        {changeHistory.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            No changes recorded yet. Updates from Reply Loop or manual edits appear here.
          </p>
        ) : (
          <ul className="mt-3 space-y-2 text-xs">
            {changeHistory.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950"
              >
                <span className="text-slate-800 dark:text-slate-200">
                  <strong>{entry.field}</strong> ({entry.previousStatus} → {entry.newStatus})
                  {entry.replyQuote ? ` — "${entry.replyQuote}"` : ''}
                </span>
                <span className="text-slate-400">
                  {new Date(entry.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
