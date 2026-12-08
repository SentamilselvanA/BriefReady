import { DECISION_CHECKLIST } from '../data/decisionChecklist.js';
import { createId } from '../utils/textUtils.js';

/**
 * Evaluates which essential project decisions are absent from the client request.
 * Only marks a decision as MISSING if neither explicit patterns nor confirmed items satisfy it.
 * @param {string} rawText
 * @param {Array<object>} confirmedItems
 * @param {Array<object>} checklist
 * @returns {Array<object>}
 */
export function detectMissingDecisions(
  rawText,
  confirmedItems = [],
  checklist = DECISION_CHECKLIST
) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return [];
  }

  const missing = [];
  const activeConfirmed = confirmedItems.filter((item) => item.status === 'CONFIRMED');

  for (const decision of checklist) {
    const satisfiedByType =
      decision.satisfiedByTypes?.length > 0 &&
      activeConfirmed.some((item) => decision.satisfiedByTypes.includes(item.type));

    const satisfiedByPattern =
      decision.explicitPatterns?.length > 0 &&
      decision.explicitPatterns.some((pattern) => pattern.test(rawText));

    if (!satisfiedByType && !satisfiedByPattern) {
      missing.push({
        id: createId('mis'),
        type: 'Missing Decision',
        decisionKey: decision.decisionKey,
        value: decision.label,
        status: 'MISSING',
        quote: null,
        start: null,
        end: null,
        priority: decision.priority,
        origin: 'auto',
        explanation: decision.explanation,
        question: decision.question,
        verified: false,
      });
    }
  }

  return missing;
}
