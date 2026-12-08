import { normalizeWhitespace } from '../utils/textUtils.js';

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'being', 'but', 'by',
  'can', 'could', 'did', 'do', 'does', 'for', 'from', 'had', 'has', 'have',
  'he', 'her', 'here', 'him', 'his', 'i', 'if', 'in', 'into', 'is', 'it',
  'its', 'may', 'might', 'my', 'no', 'not', 'of', 'on', 'or', 'our', 'out',
  'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their', 'them',
  'then', 'there', 'these', 'they', 'this', 'those', 'to', 'up', 'us', 'was',
  'we', 'were', 'what', 'when', 'where', 'which', 'who', 'will', 'with',
  'would', 'you', 'your', 'also', 'all', 'any', 'more', 'most', 'other',
]);

const EXCLUSION_CUES =
  /\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|must\s+not|mustn't|will\s+not|won't|cannot|can't|never|without|exclude|excluding|excluded|skip|omit|no\s+need|not\s+required|not\s+needed|not\s+included|not\s+supported|not\s+wanted|not\s+necessary|not\s+in\s+scope|not\s+(?:a|an|the|any)\b|out\s+of\s+scope|remove|isn't\s+(?:required|needed|included|supported|necessary)|aren't\s+(?:required|needed|included|supported|necessary))\b/i;

const TENTATIVE_CUES =
  /\b(?:may|might|could|perhaps|possibly|potentially|maybe|considering|thinking\s+(?:of|about)|exploring|evaluating|tentative(?:ly)?|optional(?:ly)?|nice\s+to\s+have|if\s+possible|not\s+finali[sz]ed|not\s+confirmed|not\s+decided|to\s+be\s+decided|tbd|unsure|uncertain|still\s+deciding)\b/i;

const CONDITIONAL_CUES =
  /\b(?:if|unless|depending\s+on|subject\s+to|conditional\s+on|assuming|provided\s+that|in\s+case)\b/i;

/**
 * Tokenizes text into normalized, meaningful lowercase words.
 * @param {string} text
 * @returns {string[]}
 */
export function tokenizeMeaningful(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .map((token) => token.replace(/^['-]+|['-]+$/g, ''))
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

/**
 * Builds a whitespace-normalized version of a source string together with a
 * map from every normalized character back to its original index.
 * @param {string} source
 * @returns {{ normalized: string, indexMap: number[] }}
 */
function buildNormalizedMap(source) {
  let normalized = '';
  const indexMap = [];
  let pendingSpace = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      pendingSpace = normalized.length > 0;
      continue;
    }
    if (pendingSpace) {
      normalized += ' ';
      indexMap.push(i);
      pendingSpace = false;
    }
    normalized += ch;
    indexMap.push(i);
  }

  return { normalized, indexMap };
}

/**
 * Locates an exact quote in the original source and returns programmatically
 * calculated character coordinates. Model-provided offsets are never trusted.
 *
 * @param {string} source
 * @param {string} quote
 * @returns {{ start: number, end: number, matchMode: string } | null}
 */
export function locateQuoteSpan(source, quote) {
  if (typeof source !== 'string' || typeof quote !== 'string') return null;
  const trimmed = quote.trim();
  if (!trimmed) return null;

  const exact = source.indexOf(trimmed);
  if (exact !== -1) {
    return { start: exact, end: exact + trimmed.length, matchMode: 'exact' };
  }

  const lowerSource = source.toLowerCase();
  const lowerQuote = trimmed.toLowerCase();
  const caseInsensitive = lowerSource.indexOf(lowerQuote);
  if (caseInsensitive !== -1) {
    return {
      start: caseInsensitive,
      end: caseInsensitive + trimmed.length,
      matchMode: 'case-insensitive',
    };
  }

  const { normalized, indexMap } = buildNormalizedMap(source);
  const normalizedQuote = normalizeWhitespace(trimmed);
  const normalizedIndex = normalized
    .toLowerCase()
    .indexOf(normalizedQuote.toLowerCase());

  if (normalizedIndex !== -1 && normalizedQuote.length > 0) {
    const start = indexMap[normalizedIndex];
    const endMapIndex = normalizedIndex + normalizedQuote.length - 1;
    const end = indexMap[Math.min(endMapIndex, indexMap.length - 1)] + 1;
    if (typeof start === 'number' && typeof end === 'number' && end > start) {
      return { start, end, matchMode: 'whitespace-normalized' };
    }
  }

  return null;
}

/**
 * Returns the sentence and contrastive clause containing a span.
 * @param {string} source
 * @param {number} start
 * @param {number} end
 * @returns {{ sentence: string, sentenceStart: number, clauseText: string, clauseStart: number }}
 */
export function getEvidenceContext(source, start, end) {
  const safeStart = Math.max(0, Math.min(start, source.length));
  const safeEnd = Math.max(safeStart, Math.min(end, source.length));

  let sentenceStart = safeStart;
  while (sentenceStart > 0 && !/[.!?\n]/.test(source[sentenceStart - 1])) {
    sentenceStart -= 1;
  }
  let sentenceEnd = safeEnd;
  while (sentenceEnd < source.length && !/[.!?\n]/.test(source[sentenceEnd])) {
    sentenceEnd += 1;
  }
  const sentence = source.slice(sentenceStart, sentenceEnd);

  const localStart = Math.max(0, safeStart - sentenceStart);
  const localEnd = Math.max(localStart, safeEnd - sentenceStart);
  const splitter = /(?:;|,\s*(?:but|however|although|though|whereas)\b|\b(?:but|however|although|though|whereas)\b)/gi;

  let clauseStart = 0;
  let match;
  while ((match = splitter.exec(sentence)) !== null) {
    if (match.index >= localEnd) break;
    if (match.index + match[0].length <= localStart) {
      clauseStart = match.index + match[0].length;
    }
  }

  let clauseEnd = sentence.length;
  splitter.lastIndex = clauseStart;
  const nextMatch = splitter.exec(sentence);
  if (nextMatch && nextMatch.index > localStart) {
    clauseEnd = nextMatch.index;
  }

  return {
    sentence,
    sentenceStart,
    clauseText: sentence.slice(clauseStart, clauseEnd),
    clauseStart: sentenceStart + clauseStart,
  };
}

/**
 * Classifies the surrounding language for negation, tentative modality,
 * conditions, and explicit exclusions.
 * @param {string} clauseText
 * @returns {{ negated: boolean, tentative: boolean, conditional: boolean, exclusion: boolean }}
 */
export function classifyEvidenceLanguage(clauseText = '') {
  const text = String(clauseText);
  const negated = EXCLUSION_CUES.test(text) || /\bno\b/i.test(text);
  const tentative = TENTATIVE_CUES.test(text);
  const conditional = CONDITIONAL_CUES.test(text);
  return {
    negated,
    tentative,
    conditional,
    exclusion: EXCLUSION_CUES.test(text),
  };
}

function hasNumericSupport(item) {
  const haystack = `${item.quote || ''} ${item.value || ''}`;
  return /\d/.test(haystack) || /[$€£¥₹]/.test(haystack);
}

function hasDateSupport(item) {
  const haystack = `${item.quote || ''} ${item.value || ''}`;
  return (
    /\d/.test(haystack) ||
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|q[1-4]|week|month|year|day)\w*\b/i.test(
      haystack
    )
  );
}

/**
 * Checks whether the evidence text has at least some lexical relationship with
 * the extracted meaning. This is intentionally conservative: failure raises a
 * human-review flag rather than silently accepting an invented meaning.
 * @param {object} item
 * @returns {{ supported: boolean, overlap: string[] }}
 */
export function checkSemanticSupport(item) {
  const evidenceTokens = new Set(tokenizeMeaningful(item.quote || ''));
  const meaningTokens = new Set(
    tokenizeMeaningful(
      [item.value, item.name, item.action, item.object, item.actor]
        .filter(Boolean)
        .join(' ')
        .replace(/^(?:excluded|client responsibility|developer responsibility|platform|capacity|budget|scope count|compliance)\s*:?\s*/i, '')
    )
  );

  const overlap = [...evidenceTokens].filter((token) => meaningTokens.has(token));

  if (item.type === 'Date' || item.subType === 'deadline') {
    return { supported: hasDateSupport(item), overlap };
  }
  if (item.subType === 'budget' || item.subType === 'capacity' || item.subType === 'pages') {
    return { supported: hasNumericSupport(item), overlap };
  }
  if (item.type === 'Constraint' && item.subType === 'exclusion') {
    return { supported: true, overlap };
  }

  return { supported: overlap.length > 0, overlap };
}

/**
 * Verifies one requirement item against the source text and returns a
 * normalized verification result. It does not mutate the input.
 *
 * @param {string} source
 * @param {object} item
 * @returns {{
 *   span: { start: number, end: number, matchMode: string } | null,
 *   context: object | null,
 *   language: object | null,
 *   support: object | null,
 *   status: string,
 *   reason: string | null,
 *   needsReview: boolean,
 *   verified: boolean
 * }}
 */
export function verifyItemEvidence(source, item) {
  const originalStatus = String(item.status || '').toUpperCase();
  const isVerifiable = originalStatus === 'CONFIRMED' || originalStatus === 'EXCLUDED';

  if (!isVerifiable) {
    return {
      span: null,
      context: null,
      language: null,
      support: null,
      status: originalStatus || 'UNCLEAR',
      reason: null,
      needsReview: false,
      verified: false,
    };
  }

  if (!item.quote || typeof item.quote !== 'string' || !item.quote.trim()) {
    return {
      span: null,
      context: null,
      language: null,
      support: null,
      status: 'UNCLEAR',
      reason: 'Missing evidence quotation.',
      needsReview: true,
      verified: false,
    };
  }

  const span = locateQuoteSpan(source, item.quote);
  if (!span) {
    return {
      span: null,
      context: null,
      language: null,
      support: null,
      status: 'UNCLEAR',
      reason: `Evidence quote "${item.quote}" was not found in the source text.`,
      needsReview: true,
      verified: false,
    };
  }

  const context = getEvidenceContext(source, span.start, span.end);
  const language = classifyEvidenceLanguage(context.clauseText);
  const support = checkSemanticSupport(item);

  if (originalStatus === 'EXCLUDED') {
    if (!language.negated) {
      return {
        span,
        context,
        language,
        support,
        status: 'UNCLEAR',
        reason: 'Exclusion was claimed, but the surrounding text does not contain explicit exclusion or negation wording.',
        needsReview: true,
        verified: false,
      };
    }
    if (language.tentative || language.conditional) {
      return {
        span,
        context,
        language,
        support,
        status: 'UNCLEAR',
        reason: 'Exclusion is tentative or conditional and must be confirmed by the client.',
        needsReview: true,
        verified: false,
      };
    }
    return {
      span,
      context,
      language,
      support,
      status: 'EXCLUDED',
      reason: null,
      needsReview: false,
      verified: true,
    };
  }

  if (language.tentative || language.conditional) {
    return {
      span,
      context,
      language,
      support,
      status: 'UNCLEAR',
      reason: 'Evidence uses tentative or conditional wording; it cannot be treated as a confirmed requirement.',
      needsReview: true,
      verified: false,
    };
  }

  if (language.negated) {
    return {
      span,
      context,
      language,
      support,
      status: 'UNCLEAR',
      reason: 'Evidence is negated or excluded in the original request and does not support a confirmed requirement.',
      needsReview: true,
      verified: false,
    };
  }

  if (item.source === 'ai' && item.origin !== 'user' && !support.supported) {
    return {
      span,
      context,
      language,
      support,
      status: 'UNCLEAR',
      reason: 'The quotation could not be related to the extracted meaning strongly enough to confirm it automatically.',
      needsReview: true,
      verified: false,
    };
  }

  return {
    span,
    context,
    language,
    support,
    status: 'CONFIRMED',
    reason: null,
    needsReview: item.source === 'ai' ? !support.supported : false,
    verified: true,
  };
}

/**
 * Extracts a canonical subject key used for conservative contradiction checks.
 * @param {object} item
 * @returns {string}
 */
export function getRequirementSubjectKey(item) {
  const raw = [item.object, item.action, item.name, item.value]
    .filter(Boolean)
    .map((field) =>
      String(field)
        .replace(
          /^(?:excluded|client responsibility|developer responsibility|actor responsibility|platform|capacity|budget|scope count|compliance)\s*:\s*/i,
          ''
        )
        .replace(/^excluded\s+/i, '')
    )
    .join(' ');
  return [...new Set(tokenizeMeaningful(raw))]
    .filter((token) => token !== 'excluded')
    .sort()
    .join(' ');
}
