import { useState } from 'react';
import { MessageSquare, Copy, Check } from 'lucide-react';
import { PRIORITY_CONFIG } from './statusStyles.js';
import { copyTextToClipboard, formatQuestionsAsText } from '../utils/exportUtils.js';

const PRIORITIES = ['BLOCKING', 'SCOPE-CHANGING', 'NICE TO SETTLE'];

export default function ClientQuestions({ questions }) {
  const [copiedKey, setCopiedKey] = useState(null);

  const handleCopy = async (key, text) => {
    await copyTextToClipboard(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="soft-card rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-400" aria-hidden="true" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Prioritised Client Questions ({questions.total})
          </h3>
        </div>

        {questions.total > 0 && (
          <button
            type="button"
            onClick={() => handleCopy('all-questions', formatQuestionsAsText(questions))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-200 bg-fuchsia-50/80 px-3 py-1.5 text-xs font-semibold text-fuchsia-800 hover:bg-fuchsia-100 dark:border-fuchsia-800 dark:bg-fuchsia-950/60 dark:text-fuchsia-300"
          >
            {copiedKey === 'all-questions' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Copied All!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy All Questions
              </>
            )}
          </button>
        )}
      </div>

      {questions.total === 0 ? (
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
          All key requirements are confirmed—no pending client questions remain.
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          {PRIORITIES.map((priority) => {
            const list = questions[priority] || [];
            if (list.length === 0) return null;
            const meta = PRIORITY_CONFIG[priority];

            return (
              <div key={priority} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-bold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {meta.description}
                    </span>
                  </div>
                </div>

                <ul className="space-y-2">
                  {list.map((q) => (
                    <li
                      key={q.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="text-sm text-slate-800 dark:text-slate-200">
                        <p className="font-medium">{q.question}</p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          From {q.sourceStatus}: {q.topic}
                          {q.quote ? ` ("${q.quote}")` : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopy(q.id, q.question)}
                        aria-label={`Copy question: ${q.question}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {copiedKey === q.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Copy
                          </>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
