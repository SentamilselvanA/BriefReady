import {
  classifyEvidenceLanguage,
  getEvidenceContext,
  getRequirementSubjectKey,
  locateQuoteSpan,
  tokenizeMeaningful,
} from '../../src/services/evidenceVerifier.js';

const USER_LIKE_ACTOR =
  /\b(?:faculty|teacher|staff|employee|admin|administrator|operator|driver|delivery\s+partner|volunteer|student)\b/i;

/**
 * Independent deterministic second-pass verifier. It runs after extraction and
 * after the Truth Guard, and is allowed to reject or flag items that the first
 * pass accepted. It never promotes an item to CONFIRMED.
 *
 * Checks:
 * - confirmed/excluded item must have a locatable exact quotation;
 * - surrounding language must not be negated, tentative, or conditional;
 * - exclusions must use explicit exclusion wording;
 * - duplicate confirmations are flagged for human review;
 * - operational user roles are not mislabelled as client or developer.
 *
 * @param {Array<object>} items
 * @param {string} sourceText
 * @param {{ contradictions?: Array<object> }} [options]
 * @returns {{ items: Array<object>, flags: Array<object>, stats: object }}
 */
export function verifyExtractedRequirements(items = [], sourceText = '', options = {}) {
  const flags = [];
  let checked = 0;
  let passed = 0;
  let flagged = 0;
  let downgraded = 0;

  const nextItems = items.map((item) => {
    const status = String(item.status || 'UNCLEAR').toUpperCase();
    const isAccepted = status === 'CONFIRMED' || status === 'EXCLUDED';
    const next = { ...item };

    // Responsibility role correction applies to unresolved items too.
    if (
      next.type === 'Responsibility' &&
      (next.responsibilityType === 'client' || next.responsibilityType === 'developer') &&
      USER_LIKE_ACTOR.test(`${next.actor || ''} ${next.value || ''}`)
    ) {
      next.responsibilityType = 'user_actor';
      next.subType = 'user_actor';
      next.needsReview = true;
      next.secondPassFlag = 'Operational user role was reclassified as a user actor, not the client or developer.';
      flags.push({
        itemId: next.id,
        code: 'RESPONSIBILITY_ACTOR',
        message: next.secondPassFlag,
      });
      flagged += 1;
    }

    if (!isAccepted) {
      return next;
    }

    checked += 1;
    const quote = next.quote;
    const span = quote ? locateQuoteSpan(sourceText, quote) : null;

    if (!span) {
      downgraded += 1;
      flags.push({
        itemId: next.id,
        code: 'EVIDENCE_NOT_FOUND',
        message: 'Second pass could not locate the quote in the original request.',
      });
      return {
        ...next,
        status: 'UNCLEAR',
        verified: false,
        needsReview: true,
        truthGuardFailed: true,
        truthGuardReason: 'Second-pass verification could not locate the evidence quote.',
        secondPassFlag: 'Evidence quote could not be located during independent verification.',
      };
    }

    const context = getEvidenceContext(sourceText, span.start, span.end);
    const language = classifyEvidenceLanguage(context.clauseText);

    if (status === 'EXCLUDED' && !language.exclusion) {
      downgraded += 1;
      flags.push({
        itemId: next.id,
        code: 'WEAK_EXCLUSION',
        message: 'Exclusion lacks explicit exclusion wording.',
      });
      return {
        ...next,
        status: 'UNCLEAR',
        verified: false,
        needsReview: true,
        truthGuardFailed: true,
        truthGuardReason: 'Second pass found no explicit exclusion wording.',
        secondPassFlag: 'Exclusion was not explicit enough to accept automatically.',
      };
    }

    if (status === 'CONFIRMED' && (language.negated || language.tentative || language.conditional)) {
      downgraded += 1;
      flags.push({
        itemId: next.id,
        code: 'UNSUPPORTED_CONFIRMATION',
        message: 'Confirmed item is negated, tentative, or conditional in context.',
      });
      return {
        ...next,
        status: 'UNCLEAR',
        verified: false,
        needsReview: true,
        truthGuardFailed: true,
        truthGuardReason:
          'Second-pass verification found negated, tentative, or conditional context.',
        secondPassFlag: 'This confirmation was not supported by the surrounding language.',
      };
    }

    if (next.source === 'ai') {
      const evidenceTokens = new Set(tokenizeMeaningful(quote));
      const meaningTokens = new Set(
        tokenizeMeaningful([next.value, next.actor, next.action, next.object].filter(Boolean).join(' '))
      );
      const overlap = [...evidenceTokens].filter((t) => meaningTokens.has(t));
      if (overlap.length === 0) {
        flagged += 1;
        flags.push({
          itemId: next.id,
          code: 'WEAK_SUPPORT',
          message: 'AI item has no meaningful lexical overlap with its evidence.',
        });
        next.needsReview = true;
        next.secondPassFlag = 'Evidence support is weak; human review recommended.';
        return next;
      }
    }

    passed += 1;
    next.secondPassVerified = true;
    next.evidenceSentence = context.sentence.trim();
    return next;
  });

  // Duplicate confirmations: keep the first, flag the rest.
  const seenSubjects = new Map();
  for (const item of nextItems) {
    if (item.status !== 'CONFIRMED') continue;
    const key = getRequirementSubjectKey(item);
    if (!key) continue;
    if (seenSubjects.has(key)) {
      const first = seenSubjects.get(key);
      if (first.start === item.start && first.end === item.end) {
        item.needsReview = true;
        item.secondPassFlag = 'Duplicate confirmation detected.';
        flags.push({
          itemId: item.id,
          code: 'DUPLICATE',
          message: `Duplicate of ${first.id}.`,
        });
        flagged += 1;
      }
    } else {
      seenSubjects.set(key, item);
    }
  }

  const contradictions = options.contradictions || [];
  const contradictionItemIds = new Set(
    contradictions.flatMap((c) => [c.confirmedItemId, c.excludedItemId].filter(Boolean))
  );
  for (const item of nextItems) {
    if (contradictionItemIds.has(item.id)) {
      item.needsReview = true;
      item.secondPassFlag = 'Contradiction between confirmed and excluded scope.';
    }
  }

  return {
    items: nextItems,
    flags,
    stats: {
      checked,
      passed,
      flagged,
      downgraded,
      contradictions: contradictions.length,
      mode: 'deterministic-second-pass',
    },
  };
}
