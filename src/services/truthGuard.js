import { normalizeWhitespace } from '../utils/textUtils.js';

/**
 * Truth Guard verifies that every CONFIRMED requirement is backed by genuine,
 * non-fabricated evidence at its recorded character coordinates in the original request.
 *
 * Rules:
 * 1. Check whether the evidence quote exists in the original request at [start, end].
 * 2. Allow whitespace normalization only where necessary.
 * 3. Reject evidence that does not match.
 * 4. Automatically downgrade failed CONFIRMED items to UNCLEAR.
 * 5. Emit clear warnings when verification fails.
 * 6. Only verified CONFIRMED items may enter confirmed sections of the generated brief.
 *
 * @param {string} originalText
 * @param {Array<object>} requirements
 * @returns {{ items: Array<object>, warnings: Array<object>, stats: { checked: number, passed: number, downgraded: number } }}
 */
export function runTruthGuard(originalText, requirements = []) {
  const source = typeof originalText === 'string' ? originalText : '';
  const warnings = [];
  let checked = 0;
  let passed = 0;
  let downgraded = 0;

  const verifiedItems = requirements.map((item) => {
    if (item.status !== 'CONFIRMED') {
      return {
        ...item,
        verified: false,
      };
    }

    checked += 1;

    // Rule 1: Require non-empty quote and valid character coordinates
    const hasValidRange =
      typeof item.quote === 'string' &&
      item.quote.trim().length > 0 &&
      Number.isInteger(item.start) &&
      Number.isInteger(item.end) &&
      item.start >= 0 &&
      item.end <= source.length &&
      item.start < item.end;

    if (!hasValidRange) {
      downgraded += 1;
      const reason = 'Missing or out-of-bounds evidence coordinates in original request.';
      warnings.push({
        itemId: item.id,
        value: item.value,
        reason,
      });
      return {
        ...item,
        status: 'UNCLEAR',
        verified: false,
        truthGuardFailed: true,
        truthGuardReason: reason,
        explanation: `${item.explanation ? item.explanation + ' ' : ''}[Truth Guard Warning: Downgraded to Unclear — ${reason}]`,
      };
    }

    const slice = source.slice(item.start, item.end);
    const exactMatch = slice === item.quote;
    const whitespaceNormalizedMatch =
      !exactMatch && normalizeWhitespace(slice) === normalizeWhitespace(item.quote);

    if (exactMatch || whitespaceNormalizedMatch) {
      passed += 1;
      return {
        ...item,
        verified: true,
        truthGuardFailed: false,
        truthGuardMatchMode: exactMatch ? 'exact' : 'whitespace-normalized',
      };
    }

    // Rule 3 & 4: Reject mismatch and downgrade to UNCLEAR
    downgraded += 1;
    const reason = `Recorded quote "${item.quote}" does not match original text "${slice}" at [${item.start}:${item.end}].`;
    warnings.push({
      itemId: item.id,
      value: item.value,
      reason,
    });

    return {
      ...item,
      status: 'UNCLEAR',
      verified: false,
      truthGuardFailed: true,
      truthGuardReason: reason,
      explanation: `${item.explanation ? item.explanation + ' ' : ''}[Truth Guard Warning: Downgraded to Unclear — ${reason}]`,
    };
  });

  return {
    items: verifiedItems,
    warnings,
    stats: {
      checked,
      passed,
      downgraded,
    },
  };
}
