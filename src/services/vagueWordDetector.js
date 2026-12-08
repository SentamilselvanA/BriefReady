import { VAGUE_TERMS_CONFIG } from '../data/vagueTerms.js';
import { createId, getSurroundingContext } from '../utils/textUtils.js';

/**
 * Scans the client request for vague, subjective, or open-ended wording.
 * Returns UNCLEAR requirement entries with exact evidence spans and Interpretation Forks.
 * @param {string} rawText
 * @param {Array<object>} config
 * @returns {Array<object>}
 */
export function detectVagueWords(rawText, config = VAGUE_TERMS_CONFIG) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return [];
  }

  const detected = [];
  const occupiedRanges = [];

  for (const entry of config) {
    for (const pattern of entry.patterns) {
      const regex = new RegExp(pattern.source, pattern.flags);
      let match;

      while ((match = regex.exec(rawText)) !== null) {
        const quote = match[0];
        const start = match.index;
        const end = start + quote.length;

        const overlaps = occupiedRanges.some(
          (r) => start < r.end && end > r.start
        );
        if (!quote || overlaps) {
          continue;
        }

        occupiedRanges.push({ start, end });

        const surrounding = getSurroundingContext(rawText, start, end, 45);
        const contextual = entry.contextEvaluator ? entry.contextEvaluator(surrounding) : null;

        const whyUnclear = contextual?.whyUnclear || entry.whyUnclear;
        const clarificationNeeded = contextual?.clarificationNeeded || entry.clarificationNeeded;
        const question = contextual?.question || entry.question;
        const forks = contextual?.forks || entry.forks;

        detected.push({
          id: createId('vag'),
          type: 'Vague Term',
          value: entry.label,
          vagueTermId: entry.id,
          category: entry.category,
          status: 'UNCLEAR',
          classification: 'UNCLEAR',
          quote,
          start,
          end,
          priority: entry.priority,
          origin: 'auto',
          source: 'rules',
          explanation: `${whyUnclear} Needs clarification: ${clarificationNeeded}`,
          whyUnclear,
          clarificationNeeded,
          question,
          interpretationForks: forks,
          verified: false,
        });
      }
    }
  }

  return detected.sort((a, b) => a.start - b.start);
}
