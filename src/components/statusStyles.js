import { CheckCircle2, AlertTriangle, HelpCircle, Ban } from 'lucide-react';

export const STATUS_CONFIG = {
  CONFIRMED: {
    label: 'CONFIRMED',
    icon: CheckCircle2,
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700',
    highlightClass:
      'bg-emerald-200/75 text-emerald-950 border-b-2 border-emerald-600 dark:bg-emerald-800/60 dark:text-emerald-100 dark:border-emerald-400',
    cardBorderClass: 'border-l-4 border-l-emerald-500',
  },
  UNCLEAR: {
    label: 'UNCLEAR',
    icon: AlertTriangle,
    badgeClass:
      'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700',
    highlightClass:
      'bg-amber-200/80 text-amber-950 border-b-2 border-amber-600 dark:bg-amber-800/60 dark:text-amber-100 dark:border-amber-400',
    cardBorderClass: 'border-l-4 border-l-amber-500',
  },
  MISSING: {
    label: 'MISSING',
    icon: HelpCircle,
    badgeClass:
      'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700',
    highlightClass: '',
    cardBorderClass: 'border-l-4 border-l-rose-500',
  },
  EXCLUDED: {
    label: 'EXCLUDED',
    icon: Ban,
    badgeClass:
      'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800/80 dark:text-slate-200 dark:border-slate-600',
    highlightClass:
      'bg-slate-200/80 text-slate-900 border-b-2 border-slate-600 dark:bg-slate-700/70 dark:text-slate-100 dark:border-slate-400',
    cardBorderClass: 'border-l-4 border-l-slate-500',
  },
};

export const PRIORITY_CONFIG = {
  BLOCKING: {
    label: 'BLOCKING BEFORE START',
    description: 'Must be answered before development can reasonably start.',
    badgeClass:
      'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-700',
  },
  'SCOPE-CHANGING': {
    label: 'SCOPE-CHANGING',
    description: 'Answers may significantly change effort, timeline, or architecture.',
    badgeClass:
      'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-700',
  },
  'NICE TO SETTLE': {
    label: 'NICE TO SETTLE',
    description: 'Improves clarity and alignment without blocking initial setup.',
    badgeClass:
      'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-700',
  },
};

export const ORIGIN_LABELS = {
  auto: 'Rule-based extraction',
  ai: 'AI semantic extraction',
  user: 'User-edited',
  'reply-loop': 'From Reply Loop',
};
