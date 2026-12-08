import { ShieldCheck } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200/80 bg-white py-7 dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8 dark:text-slate-400">
        <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
          <ShieldCheck className="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-400" aria-hidden="true" />
          <span className="font-display text-sm text-slate-900 dark:text-white">BriefReady</span>
          <span className="font-normal text-slate-500 dark:text-slate-400">
            — Evidence-Based Project Brief Generator
          </span>
        </div>
        <p>
          Requests are processed securely through an AI provider via this app&rsquo;s server. API keys
          stay on the server, and client data is not stored in a database.
        </p>
      </div>
    </footer>
  );
}
