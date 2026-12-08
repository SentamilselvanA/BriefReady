import { useState } from 'react';
import { Copy, Download, Check, ListChecks, MessageSquare } from 'lucide-react';
import {
  formatBriefAsMarkdown,
  formatQuestionsAsText,
  formatChecklistAsMarkdown,
  copyTextToClipboard,
  downloadTextFile,
} from '../utils/exportUtils.js';

export default function ExportControls({
  brief,
  checklist,
  questions,
  originalRequest,
}) {
  const [copiedTarget, setCopiedTarget] = useState(null);

  const markdown = formatBriefAsMarkdown({
    brief,
    checklist,
    questionsByPriority: questions,
    originalRequest,
  });

  const handleCopy = async (target, content) => {
    await copyTextToClipboard(content);
    setCopiedTarget(target);
    setTimeout(() => setCopiedTarget(null), 1800);
  };

  const handleDownloadMarkdown = () => {
    downloadTextFile('briefready-project-brief.md', markdown);
  };

  return (
    <section
      id="export-controls"
      className="soft-card rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Copy &amp; Export Final Brief
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Export your verified brief, deliverables checklist, and prioritised client questions as Markdown or plain text.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy('brief', markdown)}
            className="brand-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600"
          >
            {copiedTarget === 'brief' ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied Brief!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Brief (Markdown)
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export .md
          </button>

          <button
            type="button"
            onClick={() => handleCopy('checklist', formatChecklistAsMarkdown(checklist))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copiedTarget === 'checklist' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Copied Checklist!
              </>
            ) : (
              <>
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Checklist
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleCopy('questions', formatQuestionsAsText(questions))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copiedTarget === 'questions' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Copied Questions!
              </>
            ) : (
              <>
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Questions
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
