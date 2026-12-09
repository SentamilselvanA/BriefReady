import { Loader2, Sparkles, ShieldCheck, FileText, Check, Send, Hourglass, UserCheck } from 'lucide-react';

const STEPS = [
  { key: 'sending', icon: Send, label: 'Sending request to AI' },
  { key: 'waiting', icon: Hourglass, label: 'Waiting for Groq response' },
  { key: 'verifying', icon: ShieldCheck, label: 'Verifying evidence' },
  { key: 'second-pass', icon: UserCheck, label: 'Running second-pass verification' },
  { key: 'brief', icon: FileText, label: 'Preparing project brief' },
];

const STAGE_TO_STEP = {
  sending: 0,
  request_received: 0,
  groq_started: 1,
  groq_response_received: 2,
  ai_parsed: 2,
  truth_guard_completed: 3,
  second_pass_completed: 4,
  brief_prepared: 4,
  fallback_started: 2,
};

export default function AnalysisLoading({ stage }) {
  const activeStep = STAGE_TO_STEP[stage] ?? 0;
  const isFallback = stage === 'fallback_started';

  return (
    <section className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
      <div className="soft-card rounded-2xl border border-fuchsia-200/80 bg-white p-5 dark:border-fuchsia-900 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Loader2 className="h-4 w-4 animate-spin text-fuchsia-600 dark:text-fuchsia-400" aria-hidden="true" />
          Analysing request
        </div>
        <ul className="mt-3 space-y-2" aria-label="Analysis progress">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            const state = index < activeStep ? 'completed' : index === activeStep ? 'active' : 'pending';
            return (
              <li
                key={step.key}
                data-step-state={state}
                aria-current={state === 'active' ? 'step' : undefined}
                className={`flex items-center gap-2 text-xs ${
                  state === 'active'
                    ? 'font-semibold text-slate-900 dark:text-white'
                    : state === 'completed'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {state === 'completed' ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 text-fuchsia-600 dark:text-fuchsia-400 ${state === 'active' ? 'animate-pulse' : ''}`}
                    aria-hidden="true"
                  />
                )}
                {step.label}
                {state === 'active' && <span className="sr-only">(current step)</span>}
                {state === 'completed' && <span className="sr-only">(completed)</span>}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400" role="status">
          {isFallback
            ? 'The AI request did not complete — running the clearly labelled rule-based fallback with Truth Guard evidence verification.'
            : 'Waiting for the backend to finish the full AI pipeline (Groq extraction → Truth Guard → second-pass verification). Results are shown only when the completed analysis returns.'}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          AI analysis runs on the server; API keys never reach the browser.
        </p>
      </div>
    </section>
  );
}
