import { Loader2, Sparkles, ShieldCheck, FileText } from 'lucide-react';

const STEPS = [
  { icon: Sparkles, label: 'Extracting semantic requirements with AI' },
  { icon: ShieldCheck, label: 'Recalculating evidence spans and running Truth Guard' },
  { icon: FileText, label: 'Reconciling, verifying, and generating the brief' },
];

export default function AnalysisLoading() {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
      <div className="soft-card rounded-2xl border border-fuchsia-200/80 bg-white p-5 dark:border-fuchsia-900 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Loader2 className="h-4 w-4 animate-spin text-fuchsia-600 dark:text-fuchsia-400" aria-hidden="true" />
          Analysing request
        </div>
        <ul className="mt-3 space-y-2">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <li
                key={step.label}
                className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"
              >
                <Icon className="h-3.5 w-3.5 animate-pulse text-fuchsia-600 dark:text-fuchsia-400" aria-hidden="true" />
                {step.label}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
          If the AI provider is slow or unavailable, BriefReady automatically falls back to the
          rule-based engine and still runs Truth Guard evidence verification.
        </p>
      </div>
    </section>
  );
}
