import { ArrowRight, Trash2, AlertCircle, Lock, FileText } from 'lucide-react';
import { SAMPLE_REQUESTS } from '../data/sampleRequests.js';
import { MAX_REQUEST_LENGTH } from '../utils/textUtils.js';

export default function RequestInput({
  rawInput,
  onChangeInput,
  onAnalyse,
  onClear,
  onLoadSample,
  validationError,
  isAnalysing,
}) {
  const charCount = rawInput.length;
  const nearLimit = charCount > MAX_REQUEST_LENGTH * 0.85;
  const overLimit = charCount > MAX_REQUEST_LENGTH;

  return (
    <section id="request-input" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="soft-card rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-fuchsia-700 dark:text-fuchsia-400">
              Step 01 — Input
            </p>
            <label
              htmlFor="client-request-textarea"
              className="font-display mt-1 block text-2xl font-bold text-slate-900 dark:text-white"
            >
              Paste Client Project Request
            </label>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Preserved character-for-character. When AI analysis is available, the text is sent securely to the configured AI provider; otherwise the rule-based engine runs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_REQUESTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onLoadSample(sample.text)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-200 bg-fuchsia-50/70 px-3 py-1.5 text-xs font-semibold text-fuchsia-800 transition hover:bg-fuchsia-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 dark:border-fuchsia-800 dark:bg-fuchsia-950/50 dark:text-fuchsia-300 dark:hover:bg-fuchsia-900/60"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                {sample.id === 'default-sample'
                  ? 'Load Sample: "Build a modern website quickly."'
                  : sample.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <textarea
            id="client-request-textarea"
            rows={5}
            value={rawInput}
            onChange={(e) => onChangeInput(e.target.value)}
            placeholder='Paste a WhatsApp message, email, or chat request here... e.g. "Build a modern website quickly."'
            aria-invalid={Boolean(validationError || overLimit)}
            aria-describedby="request-input-meta"
            className="w-full rounded-xl border border-slate-200 bg-[#fafafa] px-4 py-3.5 text-sm leading-relaxed text-slate-900 placeholder-slate-400 transition focus:border-fuchsia-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-fuchsia-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:bg-slate-950"
          />

          <div
            id="request-input-meta"
            className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Plain-text only • Never executed as HTML/JS • API keys stay on the server,
                 The backend may take some time to respond during the initial startup. Please wait for 1–2 minutes for the first response
            </span>
            <span
              className={`font-semibold ${
                overLimit
                  ? 'text-rose-600 dark:text-rose-400'
                  : nearLimit
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
            </span>
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onAnalyse}
            disabled={isAnalysing}
            aria-busy={isAnalysing}
            aria-disabled={isAnalysing}
            className="brand-cta inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isAnalysing ? 'Analysing Request...' : 'Analyse Request'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onClear}
            disabled={!rawInput || isAnalysing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear
          </button>
        </div>
      </div>
    </section>
  );
}
