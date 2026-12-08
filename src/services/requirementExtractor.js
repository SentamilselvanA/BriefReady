import { createId } from '../utils/textUtils.js';

const DELIVERABLE_RULES = [
  { label: 'E-commerce website', regex: /\be-?commerce\s+(?:website|site|store|platform)\b/gi },
  { label: 'Landing page', regex: /\blanding\s+page\b/gi },
  { label: 'Portfolio website', regex: /\bportfolio\s+(?:website|site)\b/gi },
  { label: 'Web application', regex: /\bweb\s+app(?:lication)?\b/gi },
  { label: 'Mobile application', regex: /\bmobile\s+app(?:lication)?\b/gi },
  { label: 'iOS application', regex: /\bios\s+app(?:lication)?\b/gi },
  { label: 'Android application', regex: /\bandroid\s+app(?:lication)?\b/gi },
  { label: 'Admin dashboard', regex: /\badmin\s+(?:dashboard|panel|portal)\b/gi },
  { label: 'Dashboard', regex: /\bdashboard\b/gi },
  { label: 'Customer portal', regex: /\b(?:customer|client|patient|user)\s+portal\b/gi },
  { label: 'Portal', regex: /\bportal\b/gi },
  { label: 'Website', regex: /\b(?:website|web\s+site|site)\b/gi },
  { label: 'REST / Web API', regex: /\b(?:rest\s+api|graphql\s+api|backend\s+api|api)\b/gi },
  { label: 'PDF / Analytics report', regex: /\b(?:pdf\s+reports?|analytics\s+reports?|reports?)\b/gi },
  { label: 'Blog / CMS', regex: /\b(?:blog|cms)\b/gi },
  { label: 'SaaS platform', regex: /\bsaas(?:\s+platform|\s+app)?\b/gi },
  { label: 'Software tool', regex: /\bsoftware\s+(?:tool|system|application)\b/gi },
];

const FEATURE_RULES = [
  { label: 'User login / authentication', regex: /\b(?:user\s+)?(?:login|log\s+in|sign\s+in|authentication|auth)\b/gi },
  { label: 'User registration / sign-up', regex: /\b(?:user\s+)?(?:registration|register|sign\s+up|signup|account\s+creation)\b/gi },
  { label: 'Search and filtering', regex: /\b(?:product\s+search|search(?:\s+bar)?|filtering|filters)\b/gi },
  { label: 'Payment / checkout', regex: /\b(?:stripe\s+checkout|paypal\s+checkout|online\s+payments?|payment\s+processing|payments?|checkout)\b/gi },
  { label: 'Appointment booking / scheduling', regex: /\b(?:appointment\s+booking|booking(?:\s+system)?|scheduling|reservations?)\b/gi },
  { label: 'Notifications', regex: /\b(?:email\s+notifications?|push\s+notifications?|sms\s+notifications?|notifications?|alerts?)\b/gi },
  { label: 'Chat / messaging', regex: /\b(?:live\s+chat|chat|messaging)\b/gi },
  { label: 'User profiles', regex: /\b(?:user\s+profiles?|profiles?)\b/gi },
  { label: 'Analytics / charts', regex: /\b(?:analytics|charts?|metrics\s+view)\b/gi },
  { label: 'File upload', regex: /\b(?:file\s+uploads?|image\s+uploads?|uploads?)\b/gi },
  { label: 'Export / download', regex: /\b(?:downloadable\s+pdf(?:\s+reports?)?|pdf\s+export|csv\s+export|data\s+export)\b/gi },
  { label: 'Shopping cart', regex: /\b(?:shopping\s+cart|cart)\b/gi },
  { label: 'Contact form', regex: /\b(?:contact\s+form|lead\s+form|inquiry\s+form)\b/gi },
  { label: 'Multi-language support', regex: /\b(?:multi[-\s]?language|localization|i18n)\b/gi },
  { label: 'Dark mode', regex: /\bdark\s+mode\b/gi },
  { label: 'Role-based permissions', regex: /\b(?:role[-\s]?based\s+access|roles?\s+and\s+permissions|rbac)\b/gi },
];

const CONSTRAINT_RULES = [
  {
    label: 'Technology stack',
    regex: /\b(?:react(?:\.js)?|next\.?js|vue(?:\.js)?|angular|svelte|wordpress|shopify|webflow|tailwind(?:\s+css)?|node\.?js|python|django|flask|laravel|flutter|react\s+native|supabase|firebase|postgresql|mongodb|stripe)\b/gi,
    formatValue: (m) => `Uses ${m}`,
  },
  {
    label: 'Platform requirement',
    regex: /\b(?:ios\s+and\s+android|ios|android|cross[-\s]?platform|mobile[-\s]?first|desktop\s+and\s+mobile)\b/gi,
    formatValue: (m) => `Platform: ${m}`,
  },
  {
    label: 'Page / screen count',
    regex: /\b(?:\d+\s*(?:\+\s*)?(?:pages?|screens?|views?)|(?:one|single|two|three|four|five|six|seven|eight|nine|ten)\s+(?:page|pages|screen|screens)|single[-\s]?page)\b/gi,
    formatValue: (m) => `Scope count: ${m}`,
  },
  {
    label: 'Stated budget',
    regex: /\b(?:budget\s*(?:is|of|:|around|under|up\s+to)?\s*)?[$€£¥₹]\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*[kKmM])?\b/gi,
    formatValue: (m) => `Budget stated: ${m.trim()}`,
  },
  {
    label: 'Compliance / accessibility',
    regex: /\b(?:wcag(?:\s+2\.[012])?(?:\s+aa)?|gdpr|hipaa|ada\s+compliant)\b/gi,
    formatValue: (m) => `Compliance: ${m}`,
  },
];

const DATE_RULES = [
  {
    label: 'Target deadline',
    regex: /\b(?:(?:launch\s+)?deadline\s*(?:is|of|:)?\s*|by\s+|before\s+|due\s+(?:on|by)?\s*|on\s+)(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|q[1-4](?:\s+\d{4})?)\b/gi,
  },
  {
    label: 'Timeframe duration',
    regex: /\b(?:within|in)\s+\d+\s+(?:days?|weeks?|months?)\b/gi,
  },
];

const RESPONSIBILITY_RULES = [
  {
    label: 'Client responsibility',
    regex: /\b(?:we|i|client)\s+(?:will\s+)?(?:provide|supply|send|deliver|share)\s+[^.;!\n]{3,75}/gi,
  },
  {
    label: 'Developer responsibility',
    regex: /\b(?:you|developer|designer|team|agency)\s+(?:will\s+|need\s+to\s+|should\s+)?(?:provide|write|create|source|supply|handle)\s+[^.;!\n]{3,75}/gi,
  },
  {
    label: 'Existing brand assets',
    regex: /\b(?:we|i)\s+(?:already\s+)?have\s+(?:all\s+|the\s+|a\s+)?(?:logo|brand\s+guidelines|content|copy|images?|photos?|figma\s+design)\b[^.;!\n]{0,40}/gi,
  },
];

const AMBIGUOUS_NOUN_RULES = [
  {
    label: 'Unspecified solution ("something" / "system" / "tool")',
    regex: /\b(?:something|a\s+system|a\s+solution|digital\s+thing)\b/gi,
    explanation: 'Generic phrasing does not specify whether the deliverable is a website, mobile app, internal tool, or integration.',
  },
];

function isNegated(text, matchStart) {
  const lookback = text.slice(Math.max(0, matchStart - 24), matchStart).toLowerCase();
  return /\b(?:no|not|without|don't\s+need|do\s+not\s+need|exclude|skip)\s*$/.test(lookback);
}

function overlapsExisting(ranges, start, end) {
  return ranges.some((r) => start < r.end && end > r.start);
}

function collectRuleMatches(text, rules, type, status, options = {}) {
  const results = [];
  const occupied = [];

  for (const rule of rules) {
    const regex = new RegExp(rule.regex.source, rule.regex.flags);
    let match;
    while ((match = regex.exec(text)) !== null) {
      const quote = match[0];
      const start = match.index;
      const end = start + quote.length;

      if (!quote || overlapsExisting(occupied, start, end)) {
        continue;
      }

      if (options.checkNegation && isNegated(text, start)) {
        occupied.push({ start, end });
        results.push({
          id: createId('con'),
          type: 'Constraint',
          value: `Excluded: ${rule.label}`,
          status: 'CONFIRMED',
          quote,
          start,
          end,
          priority: 'SCOPE-CHANGING',
          origin: 'auto',
          explanation: `Explicit exclusion detected near "${quote}" in the client message.`,
          verified: false,
        });
        continue;
      }

      occupied.push({ start, end });
      const value = rule.formatValue ? rule.formatValue(quote) : rule.label;

      results.push({
        id: createId(type.toLowerCase().slice(0, 3)),
        type,
        value,
        status,
        quote,
        start,
        end,
        priority: options.priority || 'SCOPE-CHANGING',
        origin: 'auto',
        explanation:
          rule.explanation ||
          `Explicitly stated as "${quote}" in the original client request.`,
        verified: false,
      });
    }
  }

  return results;
}

/**
 * Extracts structured requirements directly from the raw client request text.
 * Preserves exact substring quotes and character positions for Truth Guard verification.
 * @param {string} rawText
 * @returns {Array<object>}
 */
export function extractRequirements(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return [];
  }

  const deliverables = collectRuleMatches(rawText, DELIVERABLE_RULES, 'Deliverable', 'CONFIRMED', {
    priority: 'BLOCKING',
  });

  const features = collectRuleMatches(rawText, FEATURE_RULES, 'Feature', 'CONFIRMED', {
    priority: 'SCOPE-CHANGING',
    checkNegation: true,
  });

  const constraints = collectRuleMatches(rawText, CONSTRAINT_RULES, 'Constraint', 'CONFIRMED', {
    priority: 'SCOPE-CHANGING',
  });

  const dates = collectRuleMatches(rawText, DATE_RULES, 'Date', 'CONFIRMED', {
    priority: 'BLOCKING',
  });

  const responsibilities = collectRuleMatches(
    rawText,
    RESPONSIBILITY_RULES,
    'Responsibility',
    'CONFIRMED',
    { priority: 'BLOCKING' }
  );

  const ambiguous = collectRuleMatches(rawText, AMBIGUOUS_NOUN_RULES, 'Unclear Scope', 'UNCLEAR', {
    priority: 'BLOCKING',
  });

  // Deduplicate identical semantic values in Confirmed items while keeping first exact evidence span
  const seenConfirmed = new Set();
  const dedupedConfirmed = [];

  for (const item of [...deliverables, ...features, ...constraints, ...dates, ...responsibilities]) {
    const key = `${item.type}::${item.value.toLowerCase()}`;
    if (!seenConfirmed.has(key)) {
      seenConfirmed.add(key);
      dedupedConfirmed.push(item);
    }
  }

  return [...dedupedConfirmed, ...ambiguous];
}
