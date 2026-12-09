import { createId } from '../utils/textUtils.js';

const DELIVERABLE_RULES = [
  {
    label: 'Online clothing store',
    regex: /\bonline\s+clothing\s+(?:store|shop|website|platform)\b/gi,
  },
  {
    label: 'Food delivery application',
    regex: /\bfood\s+delivery\s+(?:app(?:lication)?|platform|system|website)\b/gi,
  },
  {
    label: 'Management system',
    regex: /\b(?:college|school|hospital|clinic|inventory|order|learning|student|employee|restaurant)\s+management\s+system\b/gi,
  },
  { label: 'E-commerce website', regex: /\be-?commerce\s+(?:website|site|store|platform)\b/gi },
  { label: 'Online store', regex: /\bonline\s+(?:store|shop|storefront)\b/gi },
  { label: 'Landing page', regex: /\blanding\s+page\b/gi },
  { label: 'Portfolio website', regex: /\bportfolio\s+(?:website|site)\b/gi },
  { label: 'Web application', regex: /\bweb\s+app(?:lication)?\b/gi },
  { label: 'Mobile application', regex: /\bmobile\s+app(?:lication)?\b/gi },
  { label: 'iOS application', regex: /\bios\s+app(?:lication)?\b/gi },
  { label: 'Android application', regex: /\bandroid\s+app(?:lication)?\b/gi },
  { label: 'Web dashboard', regex: /\b(?:separate\s+)?web\s+dashboard\b/gi },
  { label: 'Admin dashboard', regex: /\b(?:admin|restaurant|faculty|manager)\s+(?:dashboard|panel|portal)\b/gi },
  { label: 'Dashboard', regex: /\bdashboard\b/gi },
  { label: 'Portal', regex: /\b(?:customer|client|patient|student|faculty|teacher|user)\s+portal\b/gi },
  { label: 'Portal', regex: /\bportal\b/gi },
  { label: 'Website', regex: /\b(?:website|web\s+site|site)\b/gi },
  { label: 'REST / Web API', regex: /\b(?:rest\s+api|graphql\s+api|backend\s+api|api)\b/gi },
  { label: 'PDF / Analytics report', regex: /\b(?:pdf\s+reports?|analytics\s+reports?)\b/gi },
  { label: 'Blog / CMS', regex: /\b(?:blog|cms)\b/gi },
  { label: 'SaaS platform', regex: /\bsaas(?:\s+platform|\s+app)?\b/gi },
  { label: 'Software tool', regex: /\bsoftware\s+(?:tool|system|application)\b/gi },
];

const FEATURE_RULES = [
  {
    label: 'Product listings',
    regex: /\b(?:product|item|catalogue|catalog)\s+listings?\b/gi,
  },
  {
    label: 'Browse / view items',
    regex: /\b(?:browse|view|explore|inspect)\s+(?:the\s+|all\s+|available\s+)?(?:products?|clothing\s+items?|items?|catalog(?:ue)?|menu(?:\s+items?)?|restaurants?|dishes?|courses?|grades?|marks?|attendance(?:\s+records?)?|orders?|listings?)\b/gi,
  },
  {
    label: 'User login / authentication',
    regex: /\b(?:(?:student|teacher|faculty|admin|staff|customer|user|parent|restaurant|driver|delivery)\s+)?(?:login|log\s+in|sign\s+in|authentication|auth)\b/gi,
    formatValue: (m) => {
      const roleMatch = m.match(/^(student|teacher|faculty|admin|staff|customer|parent|restaurant|driver|delivery)\s+/i);
      if (roleMatch) {
        const role = roleMatch[1].charAt(0).toUpperCase() + roleMatch[1].slice(1).toLowerCase();
        return `${role} login`;
      }
      return 'User login / authentication';
    },
  },
  {
    label: 'User registration / sign-up',
    regex: /\b(?:(?:student|teacher|faculty|customer|user)\s+)?(?:registration|register|sign\s+up|signup|account\s+creation|create\s+(?:an\s+)?account)\b/gi,
  },
  {
    label: 'Add / remove items from cart',
    regex: /\b(?:add(?:\s*(?:or|and|\/)\s*remove)?|remove|update)\s+(?:items?|products?|dishes?|clothing)?\s*(?:to|from|in)\s+(?:the\s+)?(?:shopping\s+)?cart\b/gi,
  },
  {
    label: 'Shopping cart',
    regex: /\b(?:shopping\s+cart|cart)\b/gi,
  },
  {
    label: 'Place orders',
    regex: /\b(?:place|submit|create|make)\s+(?:an?\s+|food\s+|online\s+)?orders?\b/gi,
  },
  {
    label: 'Update order status',
    regex: /\b(?:update|change|manage)\s+(?:the\s+)?order\s+status(?:es)?\b/gi,
  },
  {
    label: 'Live delivery tracking',
    regex: /\blive\s+(?:delivery\s+|order\s+)?tracking\b/gi,
  },
  {
    label: 'Track orders',
    regex: /\b(?:track(?:ing)?\s+(?:the\s+|their\s+|delivery\s+|placed\s+)?orders?|order\s+tracking)\b/gi,
  },
  {
    label: 'Manage items or menus',
    regex: /\b(?:manage|add|edit|update|delete)\s+(?:the\s+|their\s+)?(?:products?|clothing\s+items?|items?|inventory|menus?|menu\s+items?|courses?|subjects?|students?|faculty)\b/gi,
    formatValue: (m) => {
      if (/menu/i.test(m)) return 'Manage menus / menu items';
      if (/product|clothing|inventory|item/i.test(m)) return 'Manage products / items';
      if (/student|course|subject|faculty/i.test(m)) return `Manage ${m.replace(/^(?:manage|add|edit|update|delete)\s+(?:the\s+|their\s+)?/i, '')}`;
      return 'Manage items or menus';
    },
  },
  {
    label: 'Generate reports',
    regex: /\b(?:generate|create|download|export|view)\s+(?:the\s+|monthly\s+|attendance\s+|sales\s+|student\s+|pdf\s+|analytics\s+)?reports?\b/gi,
  },
  {
    label: 'Upload data',
    regex: /\bupload\s+(?:the\s+)?(?:attendance\s+data|marks|grades|student\s+data|data|files?|images?|photos?|csv|documents?|menus?|products?)\b/gi,
    formatValue: (m) => `Upload ${m.replace(/^upload\s+(?:the\s+)?/i, '')}`,
  },
  {
    label: 'Search and filtering',
    regex: /\b(?:product\s+search|search\s+and\s+filter(?:ing)?|search(?:\s+bar)?|filter(?:ing)?(?:\s+by\s+\w+)?|filters)\b/gi,
  },
  {
    label: 'Payment / checkout',
    regex: /\b(?:stripe\s+checkout|paypal\s+checkout|razorpay|online\s+payments?|payment\s+integration|payment\s+processing|payments?|checkout)\b/gi,
  },
  {
    label: 'Appointment booking / scheduling',
    regex: /\b(?:appointment\s+booking|booking(?:\s+system)?|scheduling|reservations?)\b/gi,
  },
  {
    label: 'Notifications',
    regex: /\b(?:email\s+notifications?|push\s+notifications?|sms\s+notifications?|notifications?|alerts?)\b/gi,
  },
  {
    label: 'Chat / messaging',
    regex: /\b(?:live\s+chat|chatbot|chat|messaging)\b/gi,
  },
  {
    label: 'User profiles',
    regex: /\b(?:user\s+profiles?|profiles?)\b/gi,
  },
  {
    label: 'Analytics / charts',
    regex: /\b(?:analytics|charts?|metrics\s+view)\b/gi,
  },
  {
    label: 'File upload',
    regex: /\b(?:file\s+uploads?|image\s+uploads?|uploads?)\b/gi,
  },
  {
    label: 'Export / download',
    regex: /\b(?:downloadable\s+pdf(?:\s+reports?)?|pdf\s+export|csv\s+export|data\s+export)\b/gi,
  },
  {
    label: 'Create posts',
    regex: /\bcreate\s+posts?\b/gi,
  },
  {
    label: 'Comments',
    regex: /\bcomments?\b/gi,
  },
  {
    label: 'Contact form',
    regex: /\b(?:contact\s+form|lead\s+form|inquiry\s+form)\b/gi,
  },
  {
    label: 'Multi-language support',
    regex: /\b(?:multi[-\s]?language|localization|i18n)\b/gi,
  },
  {
    label: 'Dark mode',
    regex: /\bdark\s+mode\b/gi,
  },
  {
    label: 'Role-based permissions',
    regex: /\b(?:role[-\s]?based\s+access|roles?\s+and\s+permissions|rbac)\b/gi,
  },
];

const CONSTRAINT_RULES = [
  {
    label: 'Technology stack',
    subType: 'tech',
    regex: /\b(?:react(?:\.js)?|next\.?js|vue(?:\.js)?|angular|svelte|wordpress|shopify|webflow|tailwind(?:\s+css)?|node\.?js|python|django|flask|laravel|flutter|react\s+native|supabase|firebase|postgresql|mongodb|stripe)\b/gi,
    formatValue: (m) => `Uses ${m}`,
  },
  {
    label: 'Platform requirement',
    subType: 'platform',
    regex: /\b(?:mobile\s+phones?\s+and\s+desktops?|desktops?\s+and\s+mobile\s+phones?|ios\s+and\s+android|desktop\s+and\s+mobile|mobile\s+and\s+desktop|separate\s+web\s+dashboard|web\s+dashboard|android\s+app(?:lication)?|ios\s+app(?:lication)?|mobile\s+phones?|smartphones?|desktops?|tablets?|ios|android|cross[-\s]?platform|mobile[-\s]?first)\b/gi,
    formatValue: (m) => `Platform: ${m}`,
  },
  {
    label: 'Numeric capacity constraint',
    subType: 'capacity',
    regex: /\b(?:support\s+(?:at\s+least|up\s+to|over|around|more\s+than)?\s*|at\s+least\s+|up\s+to\s+|around\s+)?\d[\d,]*(?:\+)?\s+(?:students?|users?|customers?|faculty(?:\s+members?)?|teachers?|restaurants?|products?|items?|orders?(?:\s+per\s+day)?|concurrent\s+users?|vendors?|listings?|roles?)\b/gi,
    formatValue: (m) => `Capacity: ${m.trim()}`,
  },
  {
    label: 'Page / screen count',
    subType: 'pages',
    regex: /\b(?:\d+\s*(?:\+\s*)?(?:pages?|screens?|views?)|(?:one|single|two|three|four|five|six|seven|eight|nine|ten)\s+(?:page|pages|screen|screens)|single[-\s]?page)\b/gi,
    formatValue: (m) => `Scope count: ${m}`,
  },
  {
    label: 'Stated budget',
    subType: 'budget',
    regex: /\b(?:(?:estimated\s+)?budget\s*(?:is|of|:)?\s*)?(?:(?:around|approximately|approx\.?|about|roughly|under|up\s+to|over)\s+)?[$€£¥₹]\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*[kKmM])?(?:\s*(?:-\s*|to\s*)[$€£¥₹]?\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*[kKmM])?)?|\b(?:(?:estimated\s+)?budget\s*(?:is|of|:)?\s*)?(?:(?:around|approximately|approx\.?|about|roughly|under|up\s+to)\s+)?\d[\d,]*(?:\.\d{1,2})?(?:\s*[kK])?\s*(?:usd|eur|gbp|inr|cad|aud|rs\.?|rupees?|dollars?|euros?|pounds?)\b/gi,
    formatValue: (m) => {
      const cleaned = m.trim();
      const isApprox = /\b(?:around|approximately|approx\.?|about|roughly)\b/i.test(cleaned);
      return isApprox ? `Budget (approximate): ${cleaned}` : `Budget stated: ${cleaned}`;
    },
  },
  {
    label: 'Compliance / accessibility',
    subType: 'compliance',
    regex: /\b(?:wcag(?:\s+2\.[012])?(?:\s+aa)?|gdpr|hipaa|ada\s+compliant)\b/gi,
    formatValue: (m) => `Compliance: ${m}`,
  },
];

const MONTHS_PATTERN =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

const DATE_RULES = [
  {
    label: 'Target deadline',
    subType: 'deadline',
    regex: new RegExp(
      `\\b(?:(?:ready|launch|completed?|finished|delivered|due|live)\\s+(?:by|before|on)\\s+|(?:launch\\s+)?deadline\\s*(?:is|of|:)?\\s*|by\\s+|before\\s+|due\\s+(?:on|by)?\\s*|on\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTHS_PATTERN}(?:,?\\s+\\d{4})?|${MONTHS_PATTERN}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|q[1-4](?:\\s+\\d{4})?)\\b`,
      'gi'
    ),
  },
  {
    label: 'Timeframe duration',
    subType: 'deadline',
    regex: /\b(?:(?:complete(?:d)?|finish(?:ed)?|deliver(?:ed)?|ready)\s+)?(?:within|in)\s+\d+\s+(?:days?|weeks?|months?)\b/gi,
  },
];

const CLIENT_ACTOR =
  '(?:we|i|client|our\\s+(?:team|staff|company|college|store|restaurant|organization|organisation)|my\\s+team|the\\s+(?:client|college|restaurant|store))';

const DEVELOPER_ACTOR =
  '(?:you|your\\s+team|developers?|designers?|agency|freelancer)';

const USER_ACTOR =
  '(?:faculty(?:\\s+members?)?|teachers?|restaurant\\s+staff|delivery\\s+staff|delivery\\s+partners?|store\\s+owners?|restaurant\\s+owners?|operators?|admins?|administrators?)';

const RESPONSIBILITY_RULES = [
  {
    label: 'Client responsibility',
    subType: 'client_responsibility',
    regex: new RegExp(
      `\\b${CLIENT_ACTOR}\\s+(?:will\\s+)?(?:provide|supply|send|deliver|share|upload|manage|handle|prepare)\\s+[^,.;!\\n]{3,90}`,
      'gi'
    ),
    formatValue: (m) => `Client responsibility: ${m.trim()}`,
  },
  {
    label: 'Developer responsibility',
    subType: 'developer_responsibility',
    regex: new RegExp(
      `\\b${DEVELOPER_ACTOR}\\s+(?:will\\s+|need\\s+to\\s+|should\\s+|must\\s+)?(?:provide|write|create|source|supply|handle|prepare)\\s+[^,.;!\\n]{3,90}`,
      'gi'
    ),
    formatValue: (m) => `Developer responsibility: ${m.trim()}`,
  },
  {
    label: 'Existing client assets',
    subType: 'client_responsibility',
    regex: /\b(?:we|i|our\s+team)\s+(?:already\s+)?have\s+(?:all\s+|the\s+|a\s+)?(?:logo|brand\s+guidelines|content|copy|images?|photos?|figma\s+design|menu\s+details?)\b[^,.;!\n]{0,40}/gi,
    formatValue: (m) => `Client responsibility (existing assets): ${m.trim()}`,
  },
];

const USER_ACTOR_RESPONSIBILITY_RULES = [
  {
    label: 'User/actor responsibility',
    subType: 'user_actor',
    regex: new RegExp(
      `\\b${USER_ACTOR}\\s+(?:will\\s+|can\\s+|should\\s+|must\\s+|need\\s+to\\s+)?(?:upload|manage|update|handle|process|review|approve|post|enter|record|publish|maintain|provide)\\s+[^,.;!\\n]{3,90}`,
      'gi'
    ),
    formatValue: (m) => `Actor responsibility: ${m.trim()}`,
    explanation:
      'An operational user role is responsible for this activity. This does not imply that the role is the client or the developer.',
  },
];

const UNCERTAIN_RESPONSIBILITY_RULES = [
  {
    label: 'Uncertain content / asset ownership',
    subType: 'uncertain_responsibility',
    regex: /\b(?:i\s+am|we\s+are|i'm|we're)?\s*(?:not\s+sure|unsure|uncertain|don't\s+know|do\s+not\s+know)\s+about\s+(?:the\s+)?(?:content|copy|text|images?|photos?|videos?|assets?|branding|logo|menu\s+details?|data)\b[^.;!\n]{0,40}/gi,
    explanation: 'Ownership of content or assets is explicitly stated as uncertain and must be confirmed.',
  },
];

const UNFINALISED_STATEMENT_RULES = [
  {
    label: 'Unfinalised / tentative scope',
    regex: /\b(?:these|those|the\s+above|some)?\s*features?\s+(?:are|is)\s+not\s+(?:finali[sz]ed|confirmed|decided)\s*(?:yet)?\b/gi,
    explanation: 'Client explicitly noted that these features are not finalised yet.',
  },
];

const AMBIGUOUS_NOUN_RULES = [
  {
    label: 'Unspecified solution ("something" / "a system" / "a solution")',
    regex: /\b(?:something|(?<!management\s)a\s+system|a\s+solution|digital\s+thing)\b/gi,
    explanation: 'Generic phrasing does not specify whether the deliverable is a website, mobile app, internal tool, or integration.',
  },
];

/**
 * Splits rawText into sentence and sub-clause spans while preserving exact character indices.
 */
function buildClauseMap(rawText) {
  const sentences = [];
  const sentenceRegex = /[^.!?\n]+(?:[.!?]+|\n|$)/g;
  let sMatch;
  let sIdx = 0;

  while ((sMatch = sentenceRegex.exec(rawText)) !== null) {
    if (!sMatch[0].trim()) continue;
    const sentenceStart = sMatch.index;
    const sentenceEnd = sentenceStart + sMatch[0].length;
    sentences.push({
      index: sIdx,
      text: sMatch[0],
      start: sentenceStart,
      end: sentenceEnd,
      retrospectiveTentative: false,
    });
    sIdx += 1;
  }

  // Detect retrospective unfinalised markers such as "These features are not finalised yet."
  for (let i = 1; i < sentences.length; i += 1) {
    if (
      /^\s*(?:these|those|the\s+above|such)\s+(?:features?|items?|requirements?|things?)\s+(?:are|is)\s+not\s+(?:finali[sz]ed|confirmed|decided)/i.test(
        sentences[i].text
      ) ||
      /^\s*(?:this|it)\s+is\s+not\s+(?:finali[sz]ed|confirmed|decided)/i.test(sentences[i].text)
    ) {
      sentences[i - 1].retrospectiveTentative = true;
    }
  }

  // Split sentences into contrastive sub-clauses (;, but, however, although, though)
  const clauses = [];
  for (const sent of sentences) {
    const splitter = /(?:;|,\s*(?:but|however|although|though)\b|\b(?:but|however|although|though)\b)/gi;
    let lastLocal = 0;
    let cMatch;
    while ((cMatch = splitter.exec(sent.text)) !== null) {
      if (cMatch.index > lastLocal) {
        clauses.push({
          start: sent.start + lastLocal,
          end: sent.start + cMatch.index,
          text: sent.text.slice(lastLocal, cMatch.index),
          retrospectiveTentative: sent.retrospectiveTentative,
        });
      }
      lastLocal = cMatch.index;
    }
    if (lastLocal < sent.text.length) {
      clauses.push({
        start: sent.start + lastLocal,
        end: sent.end,
        text: sent.text.slice(lastLocal),
        retrospectiveTentative: sent.retrospectiveTentative,
      });
    }
  }

  return clauses;
}

function findContainingClause(clauses, start, end) {
  return (
    clauses.find((c) => start >= c.start && end <= c.end) ||
    clauses.find((c) => start < c.end && end > c.start) ||
    null
  );
}

function isClauseNegated(clauseText, localStart, localEnd) {
  const before = clauseText.slice(0, localStart).toLowerCase();
  const after = clauseText.slice(localEnd).toLowerCase();

  // Direct preceding negation cues within the same clause
  if (
    /\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|must\s+not|mustn't|will\s+not|won't|cannot|can't|never|without|exclude|excluding|skip)\b(?:\s+[\w-]+){0,6}\s*$/.test(
      before
    )
  ) {
    return true;
  }

  if (/\bno\b(?:\s+[\w-]+){0,3}\s*$/.test(before)) {
    return true;
  }

  // Trailing negation in the same clause, e.g. "No parent login is required" or "Payment is not needed"
  if (/^\s*(?:is|are|will\s+be)?\s*not\s+(?:required|needed|included|supported|wanted)\b/i.test(after)) {
    return true;
  }

  return false;
}

function isClauseTentative(clause, localStart) {
  if (!clause) return false;
  if (clause.retrospectiveTentative) return true;

  const text = clause.text;
  const before = text.slice(0, localStart);

  // Check clause-wide tentative phrasing
  if (
    /\b(?:may|might|could)\s+(?:need|want|add|require|include|support|have|be\s+(?:needed|required|added|included))\b/i.test(
      text
    ) ||
    /\b(?:considering|thinking\s+(?:of|about)|exploring|evaluating|maybe|perhaps|possibly|potentially|tentative(?:ly)?|optional(?:ly)?|nice\s+to\s+have|if\s+possible)\b/i.test(
      text
    ) ||
    /\bnot\s+(?:finali[sz]ed|confirmed|decided|sure|certain)\b/i.test(text) ||
    /\b(?:unsure|uncertain|still\s+deciding|to\s+be\s+decided|tbd)\b/i.test(text)
  ) {
    return true;
  }

  if (/\b(?:may|might|could)\b/i.test(before)) {
    return true;
  }

  return false;
}

function overlapsExisting(ranges, start, end) {
  return ranges.some((r) => start < r.end && end > r.start);
}

function collectRuleMatches(text, clauses, rules, type, defaultStatus, options = {}) {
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

      // Guard developer responsibility against possessive client prefixes ("our team", "my team")
      if (rule.subType === 'developer_responsibility') {
        const prefix = text.slice(Math.max(0, start - 6), start).toLowerCase();
        if (/\b(?:our|my)\s+$/.test(prefix)) {
          continue;
        }
      }

      const clause = findContainingClause(clauses, start, end);
      const localStart = clause ? Math.max(0, start - clause.start) : 0;
      const localEnd = clause ? Math.max(localStart, end - clause.start) : quote.length;

      const negated =
        options.checkNegation && clause
          ? isClauseNegated(clause.text, localStart, localEnd)
          : false;

      if (negated) {
        occupied.push({ start, end });
        const featureName = rule.formatValue ? rule.formatValue(quote) : rule.label;
        results.push({
          id: createId('exc'),
          type: 'Constraint',
          subType: 'exclusion',
          value: `Excluded: ${featureName}`,
          status: 'EXCLUDED',
          classification: 'EXCLUDED',
          quote,
          start,
          end,
          priority: 'SCOPE-CHANGING',
          origin: 'auto',
          source: 'rules',
          explanation: `Explicit exclusion detected ("${clause.text.trim()}") in the client message.`,
          evidenceContext: clause.text.trim(),
          verified: false,
        });
        continue;
      }

      const tentative =
        options.checkTentative && clause
          ? isClauseTentative(clause, localStart)
          : false;

      if (tentative) {
        occupied.push({ start, end });
        const rawVal = rule.formatValue ? rule.formatValue(quote) : rule.label;
        results.push({
          id: createId('unc'),
          type: 'Tentative Requirement',
          subType: rule.subType || 'tentative',
          value: `Tentative / unfinalised: ${rawVal}`,
          status: 'UNCLEAR',
          classification: 'UNCLEAR',
          quote,
          start,
          end,
          priority: 'SCOPE-CHANGING',
          origin: 'auto',
          source: 'rules',
          explanation: `Tentative or unfinalised wording in "${clause.text.trim()}" — confirm whether this is required before treating as scope.`,
          clarificationNeeded: `Confirm whether "${quote}" is definitely included in v1 or deferred.`,
          question: `Is "${quote}" definitely required for this release, or is it optional / future scope?`,
          evidenceContext: clause.text.trim(),
          verified: false,
        });
        continue;
      }

      occupied.push({ start, end });
      const value = rule.formatValue ? rule.formatValue(quote) : rule.label;

      results.push({
        id: createId(type.toLowerCase().slice(0, 3)),
        type,
        subType: rule.subType || null,
        value,
        status: defaultStatus,
        classification: defaultStatus,
        quote,
        start,
        end,
        priority: options.priority || 'SCOPE-CHANGING',
        origin: 'auto',
        source: 'rules',
        explanation:
          rule.explanation ||
          `Explicitly stated as "${quote}" in the original client request.`,
        evidenceContext: clause ? clause.text.trim() : quote,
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

  const clauses = buildClauseMap(rawText);

  const deliverables = collectRuleMatches(
    rawText,
    clauses,
    DELIVERABLE_RULES,
    'Deliverable',
    'CONFIRMED',
    { priority: 'BLOCKING', checkNegation: true, checkTentative: true }
  );

  const features = collectRuleMatches(
    rawText,
    clauses,
    FEATURE_RULES,
    'Feature',
    'CONFIRMED',
    { priority: 'SCOPE-CHANGING', checkNegation: true, checkTentative: true }
  );

  const constraints = collectRuleMatches(
    rawText,
    clauses,
    CONSTRAINT_RULES,
    'Constraint',
    'CONFIRMED',
    { priority: 'SCOPE-CHANGING', checkNegation: true, checkTentative: true }
  );

  const dates = collectRuleMatches(
    rawText,
    clauses,
    DATE_RULES,
    'Date',
    'CONFIRMED',
    { priority: 'BLOCKING', checkTentative: true }
  );

  const responsibilities = collectRuleMatches(
    rawText,
    clauses,
    RESPONSIBILITY_RULES,
    'Responsibility',
    'CONFIRMED',
    { priority: 'BLOCKING', checkNegation: true, checkTentative: true }
  );

  const actorResponsibilities = collectRuleMatches(
    rawText,
    clauses,
    USER_ACTOR_RESPONSIBILITY_RULES,
    'Responsibility',
    'CONFIRMED',
    { priority: 'BLOCKING', checkNegation: true, checkTentative: true }
  );

  const uncertainResp = collectRuleMatches(
    rawText,
    clauses,
    UNCERTAIN_RESPONSIBILITY_RULES,
    'Unclear Responsibility',
    'UNCLEAR',
    { priority: 'BLOCKING' }
  );

  const unfinalisedNotes = collectRuleMatches(
    rawText,
    clauses,
    UNFINALISED_STATEMENT_RULES,
    'Unclear Scope',
    'UNCLEAR',
    { priority: 'BLOCKING' }
  );

  const ambiguous = collectRuleMatches(
    rawText,
    clauses,
    AMBIGUOUS_NOUN_RULES,
    'Unclear Scope',
    'UNCLEAR',
    { priority: 'BLOCKING' }
  );

  // Deduplicate identical semantic items by status + type + value while keeping first exact evidence span
  const seen = new Set();
  const combined = [];

  for (const item of [
    ...deliverables,
    ...features,
    ...constraints,
    ...dates,
    ...responsibilities,
    ...actorResponsibilities,
    ...uncertainResp,
    ...unfinalisedNotes,
    ...ambiguous,
  ]) {
    const key = `${item.status}::${item.type}::${item.value.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(item);
    }
  }

  // Consolidate generic + specific deliverables for the same product when
  // they form one noun phrase (e.g. "a modern website for my online clothing
  // store" must not produce both a generic "Website" and an "Online clothing
  // store" deliverable). Separately listed deliverables ("a website, an
  // admin dashboard and a mobile app") are kept — only an immediately
  // adjacent generic+specific pair is consolidated.
  const GENERIC_DELIVERABLES = new Set(['website', 'dashboard', 'portal']);
  const sameNounPhrase = (generic, specific) => {
    const [first, second] =
      generic.start <= specific.start ? [generic, specific] : [specific, generic];
    const gap = rawText.slice(first.end, second.start);
    if (first === generic) {
      // "website for my online clothing store" / "website for our clinic"
      return /^\s+for\s+(?:my|our|the|a|an)\s+$/i.test(gap);
    }
    // "online clothing store website" (whitespace-only gap)
    return /^\s*$/.test(gap);
  };
  return combined.filter((item) => {
    if (item.type !== 'Deliverable' || !GENERIC_DELIVERABLES.has(item.value.toLowerCase())) {
      return true;
    }
    return !combined.some(
      (other) =>
        other !== item &&
        other.type === 'Deliverable' &&
        other.status === item.status &&
        !GENERIC_DELIVERABLES.has(other.value.toLowerCase()) &&
        Math.abs(other.start - item.start) < 80 &&
        sameNounPhrase(item, other)
    );
  });
}
