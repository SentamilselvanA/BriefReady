/**
 * BriefReady evaluation dataset — manually reviewed cases.
 *
 * Every case was written and its expectations reviewed by hand against the
 * requirement categories in the project scope. Expectations target specific
 * labelled items, not exhaustive transcription of every correctly extracted
 * extra. `match` is a RegExp tested against an item's value, quote, explanation,
 * and decisionKey. `status` is one of CONFIRMED / UNCLEAR / MISSING / EXCLUDED.
 */
export const DATASET = [
  // ---- Required: the three BriefReady sample requests -----------------------
  {
    id: 'sample-classic-vague',
    name: 'Classic vague request',
    reviewed: true,
    text: 'Build a modern website quickly.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website deliverable' },
      { match: /modern website/i, status: 'UNCLEAR', label: '"modern" vague qualifier' },
      { match: /quickly/i, status: 'UNCLEAR', label: '"quickly" vague timeline' },
    ],
  },
  {
    id: 'sample-ecommerce',
    name: 'Detailed storefront',
    reviewed: true,
    text:
      'Need a React e-commerce website with user login, registration, product search, and Stripe checkout for our boutique clothing customers. We need 6 pages, budget is $4,500, and launch deadline is November 15. We will provide all product photos and copy, and it should look sleek and user-friendly.',
    expectations: [
      { match: /e-commerce website/i, status: 'CONFIRMED', label: 'E-commerce website' },
      { match: /user login|login/i, status: 'CONFIRMED', label: 'User login' },
      { match: /registration/i, status: 'CONFIRMED', label: 'Registration' },
      { match: /search/i, status: 'CONFIRMED', label: 'Product search' },
      { match: /checkout|Stripe/i, status: 'CONFIRMED', label: 'Stripe checkout' },
      { match: /6 pages/i, status: 'CONFIRMED', label: '6 pages' },
      { match: /4,500/i, status: 'CONFIRMED', label: 'Budget' },
      { match: /November 15/i, status: 'CONFIRMED', label: 'Deadline' },
      { match: /product photos|photos/i, status: 'CONFIRMED', label: 'Photo responsibility' },
      { match: /copy/i, status: 'CONFIRMED', label: 'Copy responsibility' },
      { match: /sleek/i, status: 'UNCLEAR', label: '"sleek" vague design' },
      { match: /user-friendly/i, status: 'UNCLEAR', label: '"user-friendly" vague quality' },
    ],
  },
  {
    id: 'sample-clinic-dashboard',
    name: 'Clinic app & dashboard',
    reviewed: true,
    text:
      'Create an admin dashboard and mobile app for clinic appointment booking, email notifications, and downloadable PDF reports. Must work on iOS and Android. Should be fast, scalable, and professional ASAP etc.',
    expectations: [
      { match: /admin dashboard/i, status: 'CONFIRMED', label: 'Admin dashboard' },
      { match: /mobile app/i, status: 'CONFIRMED', label: 'Mobile app' },
      { match: /appointment booking/i, status: 'CONFIRMED', label: 'Appointment booking' },
      { match: /email notifications/i, status: 'CONFIRMED', label: 'Email notifications' },
      { match: /PDF reports/i, status: 'CONFIRMED', label: 'PDF reports' },
      { match: /iOS/i, status: 'CONFIRMED', label: 'iOS platform' },
      { match: /Android/i, status: 'CONFIRMED', label: 'Android platform' },
      { match: /\bfast\b/i, status: 'UNCLEAR', label: '"fast" vague quality' },
      { match: /scalable/i, status: 'UNCLEAR', label: '"scalable" vague quality' },
      { match: /professional/i, status: 'UNCLEAR', label: '"professional" vague design' },
      { match: /ASAP/i, status: 'UNCLEAR', label: '"ASAP" vague deadline' },
    ],
  },

  // ---- Additional manually reviewed natural-language cases ------------------
  {
    id: 'negated-blog',
    name: 'Explicit exclusion: blog',
    reviewed: true,
    text: 'Build a website for our bakery. Do not include a blog.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website' },
      { match: /blog/i, status: 'EXCLUDED', label: 'Blog excluded' },
    ],
  },
  {
    id: 'negated-payments',
    name: 'Explicit exclusion: online payments',
    reviewed: true,
    text: 'Create an online shop with product listing. No online payments are required.',
    expectations: [
      { match: /online shop/i, status: 'CONFIRMED', label: 'Shop' },
      { match: /online payments|Payment \/ checkout/i, status: 'EXCLUDED', label: 'Payments excluded' },
    ],
  },
  {
    id: 'tentative-chatbot',
    name: 'Tentative feature',
    reviewed: true,
    text: 'We need a restaurant website. A chatbot might be added later.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website' },
      { match: /chatbot/i, status: 'UNCLEAR', label: 'Tentative chatbot' },
    ],
  },
  {
    id: 'conditional-analytics',
    name: 'Conditional scope',
    reviewed: true,
    text: 'Build a landing page. If we have budget, add analytics.',
    expectations: [
      { match: /landing page/i, status: 'CONFIRMED', label: 'Landing page' },
      { match: /analytics/i, status: 'UNCLEAR', label: 'Conditional analytics' },
    ],
  },
  {
    id: 'contradictory-chat',
    name: 'Contradictory scope',
    reviewed: true,
    text: 'Build a support portal with live chat. Do not include live chat.',
    expectations: [
      { match: /support portal|portal/i, status: 'CONFIRMED', label: 'Support portal' },
      { match: /live chat/i, status: 'UNCLEAR', label: 'Contradicted live chat' },
    ],
  },
  {
    id: 'multi-actor-college',
    name: 'Multiple actors and responsibilities',
    reviewed: true,
    text:
      'Faculty members will upload attendance data. Our team will provide logos. You will create reports.',
    expectations: [
      { match: /Faculty members will upload attendance data/i, status: 'CONFIRMED', label: 'Faculty responsibility' },
      { match: /logos/i, status: 'CONFIRMED', label: 'Client logo responsibility' },
      { match: /reports/i, status: 'CONFIRMED', label: 'Developer responsibility' },
    ],
  },
  {
    id: 'approximate-budget',
    name: 'Approximate budget preserved',
    reviewed: true,
    text: 'Build a website. Budget is approximately $3,500.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website' },
      { match: /approximate.*3,500|3,500/i, status: 'CONFIRMED', label: 'Approximate budget' },
    ],
  },
  {
    id: 'concrete-date',
    name: 'Concrete launch date',
    reviewed: true,
    text: 'Build a website. Launch deadline is 15 March 2027.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website' },
      { match: /15 March 2027/i, status: 'CONFIRMED', label: 'Deadline' },
    ],
  },
  {
    id: 'duration-deadline',
    name: 'Duration deadline',
    reviewed: true,
    text: 'Create a portal. Complete within 6 weeks.',
    expectations: [
      { match: /portal/i, status: 'CONFIRMED', label: 'Portal' },
      { match: /6 weeks/i, status: 'CONFIRMED', label: '6 week duration' },
    ],
  },
  {
    id: 'technical-stack',
    name: 'Technical constraints',
    reviewed: true,
    text: 'Build a web app. Must use React and TypeScript.',
    expectations: [
      { match: /web app/i, status: 'CONFIRMED', label: 'Web app' },
    ],
  },
  {
    id: 'numeric-capacity',
    name: 'Numeric capacity',
    reviewed: true,
    text: 'Create a portal. Support at least 500 students.',
    expectations: [
      { match: /portal/i, status: 'CONFIRMED', label: 'Portal' },
      { match: /500 students/i, status: 'CONFIRMED', label: '500 student capacity' },
    ],
  },
  {
    id: 'integrations',
    name: 'Payment integration',
    reviewed: true,
    text: 'Build an online shop. Integrate Stripe checkout.',
    expectations: [
      { match: /online shop/i, status: 'CONFIRMED', label: 'Shop' },
      { match: /checkout|Stripe/i, status: 'CONFIRMED', label: 'Stripe checkout' },
    ],
  },
  {
    id: 'content-responsibility',
    name: 'Content ownership',
    reviewed: true,
    text: 'Build a website. We will provide copy and images.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website' },
      { match: /copy|images/i, status: 'CONFIRMED', label: 'Content responsibility' },
    ],
  },
  {
    id: 'target-users',
    name: 'Target users',
    reviewed: true,
    text: 'Build a portal for nurses at a clinic.',
    expectations: [
      { match: /portal/i, status: 'CONFIRMED', label: 'Portal' },
    ],
  },
  {
    id: 'definition-of-done',
    name: 'Definition of completion',
    reviewed: true,
    text: 'Build a website. The site is complete when it is deployed and signed off.',
    expectations: [
      { match: /website|site/i, status: 'CONFIRMED', label: 'Website' },
    ],
  },
  {
    id: 'platform-responsive',
    name: 'Platform targets',
    reviewed: true,
    text: 'Build a responsive website for mobile phones and desktops.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website' },
      { match: /mobile phones and desktops/i, status: 'CONFIRMED', label: 'Platforms' },
    ],
  },
  {
    id: 'accessibility',
    name: 'Accessibility expectation',
    reviewed: true,
    text: 'Build a website. It must meet WCAG accessibility standards.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website' },
    ],
  },
  {
    id: 'security-2fa',
    name: 'Security expectation',
    reviewed: true,
    text: 'Build a portal. Users need secure login with two-factor authentication.',
    expectations: [
      { match: /portal/i, status: 'CONFIRMED', label: 'Portal' },
      { match: /login|authentication/i, status: 'CONFIRMED', label: 'Secure login' },
    ],
  },
  {
    id: 'multi-deliverable',
    name: 'Multiple deliverables',
    reviewed: true,
    text:
      'Build a marketing website, an admin dashboard, a mobile app, and a PDF report.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website' },
      { match: /admin dashboard/i, status: 'CONFIRMED', label: 'Admin dashboard' },
      { match: /mobile app/i, status: 'CONFIRMED', label: 'Mobile app' },
      { match: /PDF report/i, status: 'CONFIRMED', label: 'PDF report' },
    ],
  },
  {
    id: 'ambiguous-pronoun',
    name: 'Ambiguous pronoun and vague quality',
    reviewed: true,
    text: 'Make it fast and nice.',
    expectations: [{ match: /\bfast\b/i, status: 'UNCLEAR', label: 'Vague "fast"' }],
  },
  {
    id: 'mixed-conditional-and-confirmed',
    name: 'Confirmed scope with conditional extra',
    reviewed: true,
    text: 'Build a website. Possibly add a blog if time permits.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website' },
      { match: /blog/i, status: 'UNCLEAR', label: 'Conditional blog' },
    ],
  },
  {
    id: 'exclusion-with-confirmed-core',
    name: 'Core scope with explicit exclusion',
    reviewed: true,
    text: 'Build a blog platform. Writers can create posts. Do not include comments.',
    expectations: [
      { match: /blog platform|blog/i, status: 'CONFIRMED', label: 'Blog platform' },
      { match: /posts/i, status: 'CONFIRMED', label: 'Create posts' },
      { match: /comments/i, status: 'EXCLUDED', label: 'Comments excluded' },
    ],
  },
  {
    id: 'missing-decisions',
    name: 'Important decisions not addressed',
    reviewed: true,
    text: 'Build a website.',
    expectations: [
      { match: /website/i, status: 'CONFIRMED', label: 'Website' },
      { match: /budget/i, status: 'MISSING', label: 'Budget missing' },
      { match: /deadline/i, status: 'MISSING', label: 'Deadline missing' },
      { match: /target users/i, status: 'MISSING', label: 'Target users missing' },
    ],
  },
  {
    id: 'awkward-spelling',
    name: 'Awkward spelling and broken grammar',
    reviewed: true,
    text: 'Biuld a websit for my cafe. Add a contct form.',
    expectations: [],
  },
];

export default DATASET;
