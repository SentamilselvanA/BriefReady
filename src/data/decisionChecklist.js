/**
 * Reusable checklist of critical project decisions.
 * Missing Detector checks whether each decision has been explicitly answered
 * in the original client request (or resolved via extracted Confirmed items).
 */
export const DECISION_CHECKLIST = [
  {
    id: 'missing-pages',
    decisionKey: 'pages_screens',
    label: 'Number of pages or screens',
    priority: 'SCOPE-CHANGING',
    question: 'How many pages or screens should be included, and what are their names/purposes?',
    explanation: 'The request does not state how many pages or screens need to be designed and built.',
    satisfiedByTypes: [],
    explicitPatterns: [
      /\b\d+\s*(?:\+\s*)?(?:pages?|screens?|views?|sections?|tabs?)\b/i,
      /\b(?:one|single|two|three|four|five|six|seven|eight|nine|ten)\s+(?:page|pages|screen|screens)\b/i,
      /\bsingle[-\s]?page\b/i,
      /\bmulti[-\s]?page\b/i,
      /\blanding\s+page\b/i,
    ],
  },
  {
    id: 'missing-features',
    decisionKey: 'required_features',
    label: 'Required features',
    priority: 'BLOCKING',
    question: 'Which specific features and user actions do you need in the first version?',
    explanation: 'No concrete functional features (such as forms, login, search, or payments) are specified.',
    satisfiedByTypes: ['Feature'],
    explicitPatterns: [
      /\b(?:features?\s+(?:include|are|:)|no\s+(?:extra\s+)?features?\s+(?:needed|required))\b/i,
    ],
  },
  {
    id: 'missing-target-users',
    decisionKey: 'target_users',
    label: 'Target users',
    priority: 'NICE TO SETTLE',
    question: 'Who are the primary target users or customers for this project?',
    explanation: 'The target audience or user persona is not explicitly identified.',
    satisfiedByTypes: [],
    explicitPatterns: [
      /\bfor\s+(?:our\s+|my\s+)?(?:customers?|clients?|patients?|students?|teachers?|admins?|staff|teams?|freelancers?|doctors?|buyers?|shoppers?|b2b|b2c|small\s+business(?:es)?|boutique|clinic|agency)\b/i,
      /\btarget\s+(?:audience|users?|market)\b/i,
    ],
  },
  {
    id: 'missing-platform',
    decisionKey: 'platform_device',
    label: 'Platform or device support',
    priority: 'SCOPE-CHANGING',
    question: 'Which platforms or devices must be supported (desktop web, mobile web, iOS, Android)?',
    explanation: 'Specific device, browser, or OS targets (e.g. mobile-first, iOS, Android, desktop) are not confirmed.',
    satisfiedByTypes: [],
    explicitPatterns: [
      /\b(?:ios|android|cross[-\s]?platform|desktop\s+and\s+mobile|mobile\s+and\s+desktop|mobile[-\s]?first|tablet|web\s+browser|chrome|safari|windows|macos)\b/i,
    ],
  },
  {
    id: 'missing-design',
    decisionKey: 'design_expectations',
    label: 'Design expectations and visual direction',
    priority: 'SCOPE-CHANGING',
    question: 'Do you have brand colors, a Figma design, logo, or reference websites to guide the visual direction?',
    explanation: 'Concrete design references, brand assets, or layout specifications are missing.',
    satisfiedByTypes: [],
    explicitPatterns: [
      /\b(?:figma|sketch|adobe\s+xd|wireframe|mockup|brand\s+(?:guide|guidelines|colors?|kit)|design\s+system|style\s+guide|dark\s+mode|minimalist)\b/i,
    ],
  },
  {
    id: 'missing-budget',
    decisionKey: 'budget',
    label: 'Budget',
    priority: 'BLOCKING',
    question: 'What is your estimated budget or budget range for this project?',
    explanation: 'No budget figure, ceiling, or range is mentioned in the request.',
    satisfiedByTypes: [],
    explicitPatterns: [
      /[$€£¥₹]\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*[kKmM])?/i,
      /\b\d[\d,]*(?:\s*[kK])?\s*(?:usd|eur|gbp|inr|cad|aud|dollars?|euros?|pounds?)\b/i,
      /\bbudget\s*(?:is|of|:|around|under|up\s+to)?\s*[$€£¥₹]?\s*\d/i,
    ],
  },
  {
    id: 'missing-deadline',
    decisionKey: 'delivery_deadline',
    label: 'Actual delivery deadline',
    priority: 'BLOCKING',
    question: 'What is your expected delivery date or target launch deadline?',
    explanation: 'No specific calendar date or measurable timeframe (days/weeks/months) is stated.',
    satisfiedByTypes: ['Date'],
    explicitPatterns: [],
  },
  {
    id: 'missing-content',
    decisionKey: 'content_ownership',
    label: 'Content and image responsibility',
    priority: 'BLOCKING',
    question: 'Who will provide the written copy, logo, and images/media for the project?',
    explanation: 'The request does not clarify whether the client supplies text/images or if copywriting/assets are needed.',
    satisfiedByTypes: ['Responsibility'],
    explicitPatterns: [
      /\b(?:we|i|client)\s+(?:will\s+)?(?:provide|supply|send|have)\s+(?:all\s+|the\s+)?(?:copy|text|content|images?|photos?|videos?|assets?|branding)\b/i,
      /\b(?:you|developer|designer)\s+(?:will\s+)?(?:write|create|source|provide)\s+(?:the\s+)?(?:copy|content|images?)\b/i,
    ],
  },
  {
    id: 'missing-integrations',
    decisionKey: 'integrations',
    label: 'Required integrations',
    priority: 'SCOPE-CHANGING',
    question: 'Are any third-party integrations needed (payment gateway, CRM, analytics, email, CMS, or external APIs)?',
    explanation: 'External services, APIs, analytics, or third-party tools are not specified.',
    satisfiedByTypes: [],
    explicitPatterns: [
      /\b(?:stripe|paypal|razorpay|shopify|hubspot|salesforce|mailchimp|sendgrid|google\s+analytics|ga4|firebase|supabase|auth0|oauth|webhook|zapier|cms|wordpress|airtable|twilio|api\s+integration)\b/i,
    ],
  },
  {
    id: 'missing-completion',
    decisionKey: 'definition_of_done',
    label: 'Definition of completion',
    priority: 'NICE TO SETTLE',
    question: 'What criteria define project completion (e.g. staging sign-off, production deployment, source code handoff)?',
    explanation: 'No acceptance criteria, deployment target, or handoff expectations are stated.',
    satisfiedByTypes: [],
    explicitPatterns: [
      /\b(?:definition\s+of\s+(?:done|completion)|acceptance\s+criteria|sign[-\s]?off|deployed\s+to|hosted\s+on|handoff|handover|launch\s+checklist)\b/i,
    ],
  },
];
