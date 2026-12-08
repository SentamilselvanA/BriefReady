import { DECISION_CHECKLIST } from '../data/decisionChecklist.js';
import { createId } from '../utils/textUtils.js';

/**
 * Evaluates which essential project decisions are absent from the client request.
 * Only marks a decision as MISSING if neither confirmed items nor explicit non-tentative patterns satisfy it.
 * @param {string} rawText
 * @param {Array<object>} extractedItems
 * @param {Array<object>} checklist
 * @returns {Array<object>}
 */
export function detectMissingDecisions(
  rawText,
  extractedItems = [],
  checklist = DECISION_CHECKLIST
) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return [];
  }

  const missing = [];
  const activeConfirmed = extractedItems.filter((item) => item.status === 'CONFIRMED');
  const hasUncertainResponsibility = extractedItems.some(
    (item) => item.type === 'Unclear Responsibility'
  );

  for (const decision of checklist) {
    // If content/asset responsibility is explicitly mixed/uncertain (e.g. "not sure about the content"),
    // keep content_ownership unresolved until clarified.
    if (
      decision.blockIfUncertainContent &&
      (hasUncertainResponsibility ||
        /\b(?:not\s+sure|unsure|uncertain)\s+about\s+(?:the\s+)?(?:content|copy|text|images?)\b/i.test(
          rawText
        ))
    ) {
      missing.push({
        id: createId('mis'),
        type: 'Missing Decision',
        decisionKey: decision.decisionKey,
        value: 'Written content / remaining asset ownership',
        status: 'MISSING',
        classification: 'MISSING',
        quote: null,
        start: null,
        end: null,
        priority: decision.priority,
        origin: 'auto',
        source: 'rules',
        explanation:
          'Some assets were mentioned, but full content/asset responsibility remains unresolved.',
        question: decision.question,
        verified: false,
      });
      continue;
    }

    const satisfiedByType =
      decision.satisfiedByTypes?.length > 0 &&
      activeConfirmed.some((item) => decision.satisfiedByTypes.includes(item.type));

    const satisfiedBySubType =
      decision.satisfiedBySubTypes?.length > 0 &&
      activeConfirmed.some(
        (item) => item.subType && decision.satisfiedBySubTypes.includes(item.subType)
      );

    // Fallback explicit pattern match (only when not contradicted by tentative/excluded phrasing)
    let satisfiedByPattern = false;
    if (decision.explicitPatterns?.length > 0) {
      satisfiedByPattern = decision.explicitPatterns.some((pattern) => pattern.test(rawText));
      if (satisfiedByPattern && decision.decisionKey === 'budget') {
        const hasTentativeBudget = extractedItems.some(
          (i) => i.status === 'UNCLEAR' && i.subType === 'budget'
        );
        if (hasTentativeBudget && !satisfiedBySubType) {
          satisfiedByPattern = false;
        }
      }
    }

    if (!satisfiedByType && !satisfiedBySubType && !satisfiedByPattern) {
      missing.push({
        id: createId('mis'),
        type: 'Missing Decision',
        decisionKey: decision.decisionKey,
        value: decision.label,
        status: 'MISSING',
        classification: 'MISSING',
        quote: null,
        start: null,
        end: null,
        priority: decision.priority,
        origin: 'auto',
        source: 'rules',
        explanation: decision.explanation,
        question: decision.question,
        verified: false,
      });
    }
  }

  return missing;
}
