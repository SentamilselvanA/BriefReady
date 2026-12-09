import { extractRequirements } from './requirementExtractor.js';
import { detectVagueWords } from './vagueWordDetector.js';
import { detectMissingDecisions } from './missingDecisionDetector.js';
import { runTruthGuard } from './truthGuard.js';
import { generateProjectBrief } from './briefGenerator.js';
import { generateClientQuestions } from './questionGenerator.js';
import { createId } from '../utils/textUtils.js';

/**
 * Generates an actionable deliverables & confirmation checklist from verified requirements.
 * Never treats unresolved decisions as agreed deliverables.
 * @param {Array<object>} requirements
 * @returns {Array<object>}
 */
export function generateDeliverablesChecklist(requirements = []) {
  const checklist = [];

  const confirmedDeliverables = requirements.filter(
    (r) => r.status === 'CONFIRMED' && r.verified && (r.type === 'Deliverable' || r.type === 'Feature')
  );

  for (const item of confirmedDeliverables) {
    checklist.push({
      id: createId('chk'),
      label: `Deliver ${item.value.toLowerCase()} (Confirmed: "${item.quote}")`,
      completed: false,
      kind: 'confirmed',
      origin: 'auto',
      requirementId: item.id,
    });
  }

  const unresolved = requirements.filter(
    (r) => r.status === 'MISSING' || r.status === 'UNCLEAR'
  );

  const seenLabels = new Set();
  for (const item of unresolved) {
    const label =
      item.status === 'MISSING'
        ? `Confirm ${item.value.toLowerCase()}`
        : `Clarify "${item.quote || item.value}" (${item.value.toLowerCase()})`;

    const normalized = label.toLowerCase();
    if (seenLabels.has(normalized)) continue;
    seenLabels.add(normalized);

    checklist.push({
      id: createId('chk'),
      label,
      completed: false,
      kind: 'pending-confirmation',
      origin: 'auto',
      requirementId: item.id,
    });
  }

  return checklist;
}

/**
 * Runs the complete deterministic rule-based analysis pipeline. This is the
 * always-available fallback and the independent evidence baseline for the hybrid
 * AI pipeline.
 * @param {string} rawText
 * @returns {object}
 */
export function analyzeClientRequest(rawText) {
  const extracted = extractRequirements(rawText);
  const vagueItems = detectVagueWords(rawText);

  // Merge extracted items and vague items, avoiding exact same quote/span duplication
  const combined = [...extracted];
  for (const v of vagueItems) {
    const dup = combined.some(
      (existing) => existing.start === v.start && existing.end === v.end && existing.status === 'UNCLEAR'
    );
    if (!dup) {
      combined.push(v);
    }
  }

  // Verify every CONFIRMED item against the preserved original text via Truth Guard
  const truthGuardResult = runTruthGuard(rawText, combined);

  // Detect missing decisions using only verified CONFIRMED items + raw text
  const missingItems = detectMissingDecisions(rawText, truthGuardResult.items);

  const allRequirements = [...truthGuardResult.items, ...missingItems];
  const brief = generateProjectBrief(allRequirements);
  const questions = generateClientQuestions(allRequirements);
  const checklist = generateDeliverablesChecklist(allRequirements);

  return {
    originalRequest: rawText,
    requirements: allRequirements,
    truthGuardWarnings: truthGuardResult.warnings,
    truthGuardStats: truthGuardResult.stats,
    contradictions: truthGuardResult.contradictions || [],
    aiQuestions: [],
    brief,
    questions,
    checklist,
    meta: {
      engine: 'fallback',
      groqCalled: false,
      aiAttempted: false,
      aiSucceeded: false,
      aiDurationMs: null,
      fallbackUsed: true,
      fallbackReason: 'LOCAL_RULE_ENGINE',
      verification: {
        mode: 'deterministic',
        ...truthGuardResult.stats,
        contradictions: truthGuardResult.contradictions?.length || 0,
        truthGuard: truthGuardResult.stats,
      },
      truthGuard: truthGuardResult.stats,
      secondPass: {
        ran: false,
        mode: 'none',
        checked: 0,
        passed: 0,
        flagged: 0,
        downgraded: 0,
        duplicatesRemoved: 0,
      },
      aiSecondPass: false,
      secondPassRan: false,
    },
  };
}
