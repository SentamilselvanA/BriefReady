/**
 * Configurable dictionary of vague or subjective terms commonly found in client requests.
 * Every entry defines why the term is ambiguous, what concrete decision is needed,
 * possible interpretation forks (explicitly non-factual), and a clarification question.
 */
export const VAGUE_TERMS_CONFIG = [
  {
    id: 'modern',
    label: 'Modern',
    patterns: [/\bmodern(?:\s+(?:website|app|design|look|ui|interface))?\b/gi],
    category: 'design',
    whyUnclear: '"Modern" is subjective and can mean anything from minimalist typography to interactive 3D animations.',
    clarificationNeeded: 'Specific visual style, reference websites, brand guidelines, or layout preferences.',
    priority: 'SCOPE-CHANGING',
    question: 'What does "modern" look like to you? Could you share 2–3 reference sites or styles you like?',
    forks: [
      'A clean, minimal layout with generous whitespace and clear typography.',
      'A bold, interactive design with custom animations, micro-interactions, and rich media.',
      'A standard SaaS/business template adapted to your existing brand colors and logo.',
    ],
  },
  {
    id: 'simple',
    label: 'Simple',
    patterns: [/\bsimple\b/gi],
    category: 'scope',
    whyUnclear: '"Simple" could refer to visual minimalism or to reducing functional scope and workflows.',
    clarificationNeeded: 'Whether simplicity applies to the visual design, the user workflow, or a reduced feature set.',
    priority: 'SCOPE-CHANGING',
    question: 'When you say "simple", do you mean a minimal visual style, fewer features, or a straightforward user flow?',
    forks: [
      'Visually minimal UI while still supporting full business logic underneath.',
      'A lightweight MVP with only core pages/features and no complex integrations.',
    ],
  },
  {
    id: 'easy-user-friendly',
    label: 'Easy / User-friendly',
    patterns: [/\b(?:easy(?:\s+to\s+use)?|user[-\s]?friendly|intuitive)\b/gi],
    category: 'usability',
    whyUnclear: 'Usability depends on who the target users are and what tasks they perform most often.',
    clarificationNeeded: 'Target user personas, accessibility needs, and key tasks that must feel effortless.',
    priority: 'NICE TO SETTLE',
    question: 'Who are the primary users, and which specific actions need to be easiest for them?',
    forks: [
      'Streamlined onboarding and mobile-first navigation for non-technical visitors.',
      'Keyboard-friendly workflows and quick filters for repeat power users or staff.',
    ],
  },
  {
    id: 'quickly',
    label: 'Quickly',
    patterns: [/\bquickly\b/gi],
    category: 'timeline',
    whyUnclear: '"Quickly" gives no target date, milestone schedule, or launch window.',
    clarificationNeeded: 'A concrete target delivery date or launch milestone.',
    priority: 'BLOCKING',
    question: 'What is your exact target delivery date or launch window?',
    forks: [
      'An urgent 1–2 week turnaround for an initial working version.',
      'A phased delivery over 4–6 weeks with a priority MVP launched first.',
    ],
  },
  {
    id: 'asap-urgent',
    label: 'ASAP / Urgent',
    patterns: [/\b(?:asap|a\.s\.a\.p\.|urgent(?:ly)?|right\s+away|immediately|soon)\b/gi],
    category: 'timeline',
    whyUnclear: 'Urgency wording does not specify an actual calendar deadline or whether phased delivery is acceptable.',
    clarificationNeeded: 'Exact deadline date, business event driving urgency, and minimum viable launch scope.',
    priority: 'BLOCKING',
    question: 'Is there a hard calendar deadline driving the urgency, and can we launch a core version first?',
    forks: [
      'A hard external deadline (event, campaign, or contract) requiring everything live by a fixed date.',
      'High priority to start immediately, with flexibility on the exact completion date.',
    ],
  },
  {
    id: 'fast',
    label: 'Fast',
    patterns: [/\bfast\b/gi],
    category: 'timeline-or-performance',
    whyUnclear: '"Fast" may mean a fast project turnaround OR fast runtime/page-load performance.',
    clarificationNeeded: 'Whether this refers to delivery speed, application load performance, or both.',
    priority: 'SCOPE-CHANGING',
    contextEvaluator: (surroundingText) => {
      const perfHints = /\b(?:load|loading|speed|performance|query|response|pagespeed|lighthouse)\b/i;
      if (perfHints.test(surroundingText)) {
        return {
          whyUnclear: '"Fast" appears near performance wording, but lacks measurable targets (e.g. page load time or Lighthouse score).',
          clarificationNeeded: 'Specific performance targets, expected traffic volume, or hosting constraints.',
          question: 'What performance targets or traffic levels do you need to support (e.g., sub-second load times)?',
          forks: [
            'Standard static/CDN optimization for fast page loads on typical broadband and mobile.',
            'Strict Core Web Vitals / sub-second SLA requiring edge caching and performance budgeting.',
          ],
        };
      }
      return null;
    },
    question: 'By "fast", do you mean a rapid delivery timeline, high application speed/performance, or both?',
    forks: [
      'Rapid project turnaround so the product launches as early as possible.',
      'High runtime performance and fast page load speeds under heavy usage.',
    ],
  },
  {
    id: 'attractive',
    label: 'Attractive / Sleek',
    patterns: [/\b(?:attractive|sleek|pretty|nice[-\s]?looking|good[-\s]?looking|stunning|beautiful)\b/gi],
    category: 'design',
    whyUnclear: 'Visual appeal varies widely by brand identity and audience expectations.',
    clarificationNeeded: 'Brand style guide, color palette, typography, or example sites you admire.',
    priority: 'SCOPE-CHANGING',
    question: 'Do you have existing brand guidelines or example designs that reflect the visual look you want?',
    forks: [
      'Editorial / luxury aesthetic with custom photography and refined typography.',
      'Vibrant, high-conversion startup look with bold accents and clear call-to-action blocks.',
    ],
  },
  {
    id: 'professional',
    label: 'Professional',
    patterns: [/\b(?:professional|polished|corporate|trustworthy)\b/gi],
    category: 'design',
    whyUnclear: '"Professional" varies across industries (e.g., legal/finance vs creative agency vs SaaS).',
    clarificationNeeded: 'Industry tone, copywriting quality, and whether brand assets already exist.',
    priority: 'NICE TO SETTLE',
    question: 'What tone and brand assets (logo, colors, copy) should we follow to match your industry expectations?',
    forks: [
      'Conservative, trust-focused layout suited for B2B, finance, or healthcare.',
      'Polished product-led presentation with customer proof and clean UI previews.',
    ],
  },
  {
    id: 'advanced',
    label: 'Advanced / Smart / Robust',
    patterns: [/\b(?:advanced|smart|powerful|robust|scalable|enterprise[-\s]?grade|full[-\s]?featured)\b/gi],
    category: 'scope',
    whyUnclear: 'Broad capability adjectives hide specific technical requirements and inflate scope unpredictably.',
    clarificationNeeded: 'Concrete list of required capabilities, scale metrics, or integrations.',
    priority: 'BLOCKING',
    question: 'Which specific advanced capabilities or scale targets are actually required for version 1?',
    forks: [
      'Clean architecture ready to grow later, with only essential features built now.',
      'Complex workflows (automation, analytics, multi-role permissions, or heavy traffic) from day one.',
    ],
  },
  {
    id: 'affordable',
    label: 'Affordable / Reasonable budget',
    patterns: [/\b(?:affordable|cheap|budget[-\s]?friendly|low[-\s]?cost|reasonable\s+(?:price|budget|cost))\b/gi],
    category: 'budget',
    whyUnclear: 'Cost expectations differ dramatically between freelancers, agencies, and project scopes.',
    clarificationNeeded: 'An explicit budget range or ceiling.',
    priority: 'BLOCKING',
    question: 'What specific budget range have you allocated for this project?',
    forks: [
      'A constrained budget best served by a focused single-page or template-based MVP.',
      'A moderate budget that can support custom design if scope is prioritized carefully.',
    ],
  },
  {
    id: 'open-ended-etc',
    label: 'Open-ended scope ("etc." / "and more")',
    patterns: [/\b(?:etc\.?|and\s+more|and\s+so\s+on|similar\s+features)\b/gi],
    category: 'scope',
    whyUnclear: 'Open-ended phrasing leaves feature boundaries undefined and creates scope-creep risk.',
    clarificationNeeded: 'An explicit, finite list of features included in the initial release.',
    priority: 'BLOCKING',
    question: 'Could you list every specific feature implied by "etc." / "and more" that must be included in v1?',
    forks: [
      'Only a few minor supporting utilities (e.g. contact form, FAQ) beyond what was named.',
      'Additional major modules that should be scoped and quoted separately.',
    ],
  },
];
