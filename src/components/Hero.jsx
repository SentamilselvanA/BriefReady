import { ShieldCheck, SearchCheck, GitFork, Lock, ArrowRight } from 'lucide-react';

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    title: 'Truth Guard — Verified Quotes Only',
    description: 'Every confirmed item must match exact characters in the original message.',
  },
  {
    icon: SearchCheck,
    iconBg: 'bg-fuchsia-50 text-fuchsia-600 dark:bg-fuchsia-950/60 dark:text-fuchsia-400',
    title: 'Evidence Trail — Click to Locate',
    description: 'Jump directly from any extracted item to its supporting phrase.',
  },
  {
    icon: GitFork,
    iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    title: 'Interpretation Forks — Zero Guessing',
    description: 'Ambiguous wording reveals possible meanings without picking one automatically.',
  },
  {
    icon: Lock,
    iconBg: 'bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400',
    title: 'Secure Server-Side AI',
    description: 'AI extraction runs through a secured server; provider API keys never reach the browser.',
  },
];

export default function Hero() {
  return (
    <section
      id="top"
      className="border-b border-slate-200/70 bg-white py-12 sm:py-16 dark:border-slate-800 dark:bg-slate-950"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        {/* Left Editorial Column */}
        <div className="lg:col-span-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-fuchsia-700 dark:text-fuchsia-400">
            Evidence-First Project Scoping
          </p>

          <h1 className="font-display mt-3 text-4xl font-bold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            Clarity Before <span className="brand-gradient-text">Execution</span>
          </h1>

          <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
            <p>
              Freelancers and product teams often receive short, unclear project requests over WhatsApp, email, or chat—leaving pages, features, budgets, and deadlines undefined.
            </p>
            <p>
              BriefReady separates explicitly{' '}
              <strong className="font-semibold text-emerald-700 dark:text-emerald-400">Confirmed</strong>{' '}
              requirements from{' '}
              <strong className="font-semibold text-amber-700 dark:text-amber-400">Unclear</strong>{' '}
              phrasing and{' '}
              <strong className="font-semibold text-rose-700 dark:text-rose-400">Missing</strong>{' '}
              decisions so you never turn an assumption into a confirmed fact.
            </p>
            <p>
              Generate an editable project brief, deliverables checklist, and prioritised client questions in seconds—grounded in verbatim evidence.
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <a
              href="#request-input"
              className="brand-cta inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white transition focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-600 focus-visible:ring-offset-2"
            >
              Start Analyzing Requests
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              No sign-up • AI-assisted, evidence-verified
            </span>
          </div>
        </div>

        {/* Right 2x2 Feature Cards Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
          {HIGHLIGHTS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="soft-card rounded-2xl border border-slate-100 bg-slate-50/60 p-5 transition hover:border-fuchsia-200/80 hover:bg-white dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-fuchsia-800/60"
              >
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.iconBg}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-3.5 text-sm font-bold text-slate-900 dark:text-white">
                  {card.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {card.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
