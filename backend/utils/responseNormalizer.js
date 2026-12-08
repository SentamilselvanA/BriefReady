import { createId } from '../../src/utils/textUtils.js';
import { locateQuoteSpan } from '../../src/services/evidenceVerifier.js';

const PRIORITY_MAP = {
  blocking: 'BLOCKING',
  'scope-changing': 'SCOPE-CHANGING',
  'nice-to-settle': 'NICE TO SETTLE',
};

function mapPriority(priority) {
  return PRIORITY_MAP[priority] || 'SCOPE-CHANGING';
}

function mapStatus(status) {
  const upper = String(status || 'unclear').toUpperCase();
  if (['CONFIRMED', 'UNCLEAR', 'MISSING', 'EXCLUDED'].includes(upper)) return upper;
  return 'UNCLEAR';
}

/**
 * Maps an AI category to the internal item type used by the existing brief,
 * question, and checklist generators.
 * @param {string} category
 * @returns {{ type: string, subType: string | null }}
 */
function mapCategory(category) {
  switch (category) {
    case 'deliverable':
      return { type: 'Deliverable', subType: null };
    case 'feature':
      return { type: 'Feature', subType: null };
    case 'technical_constraint':
      return { type: 'Constraint', subType: 'technical' };
    case 'numeric_constraint':
      return { type: 'Constraint', subType: 'numeric' };
    case 'design_quality':
      return { type: 'Constraint', subType: 'design' };
    case 'responsibility':
      return { type: 'Responsibility', subType: 'responsibility' };
    case 'uncertainty':
      return { type: 'Tentative Requirement', subType: 'tentative' };
    default:
      return { type: 'Feature', subType: null };
  }
}

function withSpan(source, quote) {
  const span = quote ? locateQuoteSpan(source, quote) : null;
  return {
    start: span ? span.start : null,
    end: span ? span.end : null,
    evidenceFound: Boolean(span),
  };
}

/**
 * Converts validated AI output into the internal requirement shape. Character
 * spans are always recalculated from the original request; any model-supplied
 * positions are ignored.
 *
 * @param {object} aiData - Zod-validated AI analysis
 * @param {string} sourceText
 * @returns {{
 *   requirements: Array<object>,
 *   aiQuestions: Array<object>,
 *   contradictions: Array<object>,
 *   vagueTerms: Array<object>,
 *   missingDecisions: Array<object>,
 *   excluded: Array<object>
 * }}
 */
export function normalizeAiAnalysis(aiData, sourceText) {
  const requirements = [];
  const vagueTerms = [];
  const missingDecisions = [];
  const excluded = [];

  for (const item of aiData.requirements || []) {
    const { type, subType } = mapCategory(item.category);
    const span = withSpan(sourceText, item.evidenceQuote);
    const isResponsibility = type === 'Responsibility';
    const value = isResponsibility
      ? `${item.actor ? `${item.actor} — ` : ''}${item.name}`
      : item.name;

    requirements.push({
      id: createId('ai'),
      aiId: item.id,
      type,
      subType,
      value,
      actor: item.actor || null,
      action: item.action || null,
      object: item.object || null,
      category: item.category,
      status: mapStatus(item.status),
      classification: mapStatus(item.status),
      quote: item.evidenceQuote || null,
      start: span.start,
      end: span.end,
      priority: mapPriority(item.priority),
      origin: 'ai',
      source: 'ai',
      explanation: item.reason || 'Extracted semantically from the original request.',
      evidenceContext: null,
      interpretationForks: [],
      verified: false,
    });
  }

  for (const item of aiData.excludedRequirements || []) {
    const span = withSpan(sourceText, item.quote);
    excluded.push({
      id: createId('aiexc'),
      type: 'Constraint',
      subType: 'exclusion',
      value: `Excluded: ${item.name}`,
      category: 'excluded',
      status: 'EXCLUDED',
      classification: 'EXCLUDED',
      quote: item.quote || null,
      start: span.start,
      end: span.end,
      priority: 'SCOPE-CHANGING',
      origin: 'ai',
      source: 'ai',
      explanation: item.reason || 'Explicitly excluded in the original request.',
      verified: false,
    });
  }

  for (const responsibility of aiData.responsibilities || []) {
    const span = withSpan(sourceText, responsibility.quote);
    const status = responsibility.status === 'confirmed' ? 'CONFIRMED' : 'UNCLEAR';
    requirements.push({
      id: createId('airesp'),
      type: 'Responsibility',
      subType: responsibility.responsibilityType || 'unknown',
      value: `${responsibility.actor} — ${responsibility.description}`,
      actor: responsibility.actor,
      responsibilityType: responsibility.responsibilityType || 'unknown',
      category: 'responsibility',
      status,
      classification: status,
      quote: responsibility.quote || null,
      start: span.start,
      end: span.end,
      priority: 'BLOCKING',
      origin: 'ai',
      source: 'ai',
      explanation: `Responsibility attributed to ${responsibility.actor} (${responsibility.responsibilityType}).`,
      verified: false,
    });
  }

  for (const term of aiData.vagueTerms || []) {
    const span = withSpan(sourceText, term.quote);
    vagueTerms.push({
      id: createId('aivag'),
      type: 'Vague Term',
      value: term.term,
      category: 'vagueness',
      status: 'UNCLEAR',
      classification: 'UNCLEAR',
      quote: term.quote || null,
      start: span.start,
      end: span.end,
      priority: mapPriority(term.priority),
      origin: 'ai',
      source: 'ai',
      explanation: `${term.whyUnclear} Needs clarification: ${term.clarificationNeeded}`,
      whyUnclear: term.whyUnclear,
      clarificationNeeded: term.clarificationNeeded,
      question: `Could you clarify what you mean by "${term.quote}"? ${term.clarificationNeeded}`,
      interpretationForks: [
        `Literal reading: "${term.quote}" means exactly what is written.`,
        `Broader reading: "${term.quote}" may include additional expectations the client has not stated.`,
      ],
      verified: false,
    });
  }

  for (const decision of aiData.missingDecisions || []) {
    missingDecisions.push({
      id: createId('aimis'),
      type: 'Missing Decision',
      decisionKey: decision.key,
      value: decision.label,
      category: 'missing-decision',
      status: 'MISSING',
      classification: 'MISSING',
      quote: null,
      start: null,
      end: null,
      priority: mapPriority(decision.priority),
      origin: 'ai',
      source: 'ai',
      explanation: decision.reason || 'Not addressed in the original request.',
      question: decision.question,
      verified: false,
    });
  }

  const aiQuestions = (aiData.clarificationQuestions || []).map((q, index) => ({
    id: `ai-q-${index + 1}`,
    question: q.question,
    priority: mapPriority(q.priority),
    topic: q.topic,
    category: 'context',
  }));

  const contradictions = (aiData.contradictions || []).map((c, index) => ({
    id: `ai-contradiction-${index + 1}`,
    description: c.description,
    quotes: c.quotes || [],
  }));

  return {
    requirements: [...requirements, ...excluded],
    aiQuestions,
    contradictions,
    vagueTerms,
    missingDecisions,
    excluded,
  };
}
