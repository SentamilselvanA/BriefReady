import { useState } from 'react';
import { GitFork, Copy, Check, AlertTriangle } from 'lucide-react';
import { copyTextToClipboard } from '../utils/exportUtils.js';

export default function InterpretationForks({ requirements, onSelectItem }) {
  const [copiedId, setCopiedId] = useState(null);

  const forkItems = requirements.filter(
    (item) =>
      item.status === 'UNCLEAR' &&
      Array.isArray(item.interpretationForks) &&
      item.interpretationForks.length > 0
  );

  const handleCopyQuestion = async (item) => {
    const q = item.question || `Could you clarify what you mean by "${item.quote}"?`;
    await copyTextToClipboard(q);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  if (forkItems.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <GitFork className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
        <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
          No Interpretation Forks Required
        </h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          No ambiguous terms with multiple interpretations are currently open.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold">
            Possible Interpretations — NOT Client Requirements
          </p>
          <p className="mt-0.5 text-xs">
            These forks illustrate what vague client phrasing might mean so you can ask the client to choose. BriefReady never picks one automatically.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {forkItems.map((item) => (
          <div
            key={item.id}
            className="soft-card flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectItem(item.id)}
                  className="text-left text-sm font-bold text-amber-800 underline decoration-amber-400 underline-offset-4 hover:text-amber-900 dark:text-amber-300"
                >
                  Term: &ldquo;{item.quote}&rdquo;
                </button>
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                  Possible Meanings
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                {item.whyUnclear || item.explanation}
              </p>

              <ul className="mt-3 space-y-2">
                {item.interpretationForks.map((fork, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <span className="mt-0.5 font-bold text-fuchsia-700 dark:text-fuchsia-400">
                      Option {idx + 1}:
                    </span>
                    <span>{fork}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Suggested question: &ldquo;{item.question}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => handleCopyQuestion(item)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copiedId === item.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    Copied Question!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Clarification Question
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
