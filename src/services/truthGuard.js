import {
  getRequirementSubjectKey,
  locateQuoteSpan,
  verifyItemEvidence,
} from './evidenceVerifier.js';

const VERIFIABLE_STATUSES = new Set(['CONFIRMED', 'EXCLUDED']);

/**
 * Truth Guard verifies that every confirmed or excluded item is backed by
 * genuine evidence at programmatically calculated coordinates in the original
 * request. It also checks the surrounding language for negation, tentative
 * modality, conditions, and explicit exclusions.
 *
 * Rules:
 * 1. Recalculate evidence coordinates from the original request. Never trust
 *    model-provided character positions.
 * 2. Reject fabricated, altered, or missing evidence.
 * 3. Downgrade tentative, conditional, or negated CONFIRMED items to UNCLEAR.
 * 4. Do not accept EXCLUDED claims without explicit exclusion wording.
 * 5. Never automatically upgrade UNCLEAR items to CONFIRMED.
 * 6. Only verified CONFIRMED items may enter confirmed brief sections.
 * 7. Detect conservative contradictions between confirmed and excluded items.
 *
 * @param {string} originalText
 * @param {Array<object>} requirements
 * @returns {{
 *   items: Array<object>,
 *   warnings: Array<object>,
 *   contradictions: Array<object>,
 *   stats: { checked: number, passed: number, downgraded: number, needsReview: number }
 * }}
 */
export function runTruthGuard(originalText, requirements = []) {
  const source = typeof originalText === 'string' ? originalText : '';
  const warnings = [];
  let checked = 0;
  let passed = 0;
  let downgraded = 0;
  let needsReview = 0;

  const verifiedItems = requirements.map((item) => {
    const status = String(item.status || 'UNCLEAR').toUpperCase();

    if (!VERIFIABLE_STATUSES.has(status)) {
      const next = {
        ...item,
        verification: {
          evidenceFound: Boolean(item.quote),
          verified: false,
          needsReview: false,
          reason: null,
        },
        verified: false,
      };

      // Recover UNCLEAR evidence spans whenever a quotation can actually be
      // found. UNCLEAR items are not promoted, but invented quotations are not
      // allowed to render as original-request evidence.
      if (status === 'UNCLEAR' && typeof item.quote === 'string' && item.quote.trim()) {
        const span = locateQuoteSpan(source, item.quote);
        next.start = span ? span.start : null;
        next.end = span ? span.end : null;
        next.verification.evidenceFound = Boolean(span);
        next.verification.evidenceStart = span?.start ?? null;
        next.verification.evidenceEnd = span?.end ?? null;
        next.verification.matchMode = span?.matchMode || null;
        next.verification.needsReview = !span;
        next.needsReview = Boolean(item.needsReview) || !span;
      }

      return next;
    }

    checked += 1;
    const result = verifyItemEvidence(source, { ...item, status });

    if (result.status === 'CONFIRMED' || result.status === 'EXCLUDED') {
      passed += 1;
    } else {
      downgraded += 1;
    }
    if (result.needsReview) {
      needsReview += 1;
    }

    const next = {
      ...item,
      status: result.status,
      verified: result.verified,
      needsReview: Boolean(result.needsReview),
      truthGuardFailed: result.status !== status,
      truthGuardReason: result.reason || null,
      truthGuardMatchMode: result.span?.matchMode || null,
      verification: {
        evidenceFound: Boolean(result.span),
        evidenceStart: result.span?.start ?? null,
        evidenceEnd: result.span?.end ?? null,
        matchMode: result.span?.matchMode || null,
        language: result.language,
        supported: result.support?.supported ?? null,
        overlap: result.support?.overlap || [],
        verified: result.verified,
        needsReview: Boolean(result.needsReview),
        reason: result.reason || null,
      },
    };

    if (result.span) {
      next.start = result.span.start;
      next.end = result.span.end;
    } else if (next.status !== status) {
      next.start = null;
      next.end = null;
    }

    if (result.context) {
      next.evidenceContext = result.context.clauseText.trim();
      next.evidenceSentence = result.context.sentence.trim();
    }

    if (result.reason) {
      warnings.push({
        itemId: item.id,
        value: item.value,
        reason: result.reason,
      });
      next.explanation = `${item.explanation ? item.explanation + ' ' : ''}[Truth Guard: ${
        result.status === 'EXCLUDED' ? 'Exclusion verified' : 'Downgraded to ' + result.status
      } — ${result.reason}]`;
    }

    return next;
  });

  // Conservative contradiction detection: a confirmed capability and an
  // exclusion for the same subject matter cannot both be accepted silently.
  const contradictions = [];
  const confirmedSubjects = new Map();
  for (const item of verifiedItems) {
    if (item.status !== 'CONFIRMED') continue;
    const key = getRequirementSubjectKey(item);
    if (!key) continue;
    confirmedSubjects.set(item.id, key);
  }

  for (const item of verifiedItems) {
    if (item.status !== 'EXCLUDED') continue;
    const key = getRequirementSubjectKey(item);
    if (!key) continue;

    const conflicting = verifiedItems.find(
      (candidate) =>
        candidate.status === 'CONFIRMED' &&
        confirmedSubjects.get(candidate.id) === key &&
        !(candidate.start === item.start && candidate.end === item.end)
    );

    if (!conflicting) continue;

    const contradiction = {
      id: `contradiction-${item.id}`,
      description: `The request both confirms and excludes "${key.replace(/\s+/g, ' ')}".`,
      confirmedItemId: conflicting.id,
      excludedItemId: item.id,
      quotes: [conflicting.quote, item.quote].filter(Boolean),
    };
    contradictions.push(contradiction);

    conflicting.status = 'UNCLEAR';
    conflicting.verified = false;
    conflicting.needsReview = true;
    conflicting.truthGuardFailed = true;
    conflicting.truthGuardReason = contradiction.description;
    conflicting.explanation = `${
      conflicting.explanation ? conflicting.explanation + ' ' : ''
    }[Truth Guard: Downgraded to UNCLEAR — ${contradiction.description}]`;
    passed = Math.max(0, passed - 1);
    downgraded += 1;
    needsReview += 1;
    warnings.push({
      itemId: conflicting.id,
      value: conflicting.value,
      reason: contradiction.description,
    });
  }

  return {
    items: verifiedItems,
    warnings,
    contradictions,
    stats: {
      checked,
      passed,
      downgraded,
      needsReview,
    },
  };
}
