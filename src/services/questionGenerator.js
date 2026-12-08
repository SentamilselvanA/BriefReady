const PRIORITY_ORDER = ['BLOCKING', 'SCOPE-CHANGING', 'NICE TO SETTLE'];

/**
 * Generates deduplicated, natural client clarification questions grouped into
 * BLOCKING, SCOPE-CHANGING, and NICE TO SETTLE from UNCLEAR and MISSING items.
 * Optional AI-generated context questions are merged in after deterministic
 * deduplication; they never become requirements.
 * @param {Array<object>} requirements
 * @param {Array<object>} aiQuestions
 * @returns {{ BLOCKING: Array<object>, 'SCOPE-CHANGING': Array<object>, 'NICE TO SETTLE': Array<object>, total: number }}
 */
export function generateClientQuestions(requirements = [], aiQuestions = []) {
  const grouped = {
    BLOCKING: [],
    'SCOPE-CHANGING': [],
    'NICE TO SETTLE': [],
  };

  const seenQuestions = new Set();
  const seenDecisionKeys = new Set();

  const unresolved = requirements.filter(
    (item) => item.status === 'UNCLEAR' || item.status === 'MISSING'
  );

  for (const item of unresolved) {
    const priority = PRIORITY_ORDER.includes(item.priority)
      ? item.priority
      : 'SCOPE-CHANGING';

    // Avoid asking duplicate timeline/budget/design questions if both vague term and missing decision target the exact same concept
    if (item.decisionKey && seenDecisionKeys.has(item.decisionKey)) {
      continue;
    }

    const questionText =
      item.question ||
      (item.quote
        ? `Could you clarify what you mean by "${item.quote}" (${item.value})?`
        : `Could you confirm your requirements for ${item.value.toLowerCase()}?`);

    const normalizedQ = questionText.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seenQuestions.has(normalizedQ)) {
      continue;
    }

    // Prevent near-duplicate deadline questions if "quickly"/"asap" already generated a blocking deadline question
    if (item.decisionKey === 'delivery_deadline') {
      const alreadyHasDeadlineQ = [...grouped.BLOCKING, ...grouped['SCOPE-CHANGING']].some(
        (q) => q.category === 'timeline' || /delivery date|deadline|launch window/i.test(q.question)
      );
      if (alreadyHasDeadlineQ) {
        continue;
      }
    }

    seenQuestions.add(normalizedQ);
    if (item.decisionKey) {
      seenDecisionKeys.add(item.decisionKey);
    }

    grouped[priority].push({
      id: `q-${item.id}`,
      requirementId: item.id,
      priority,
      sourceStatus: item.status,
      topic: item.value,
      quote: item.quote || null,
      category: item.category || item.decisionKey || 'general',
      question: questionText,
    });
  }

  const total =
    grouped.BLOCKING.length +
    grouped['SCOPE-CHANGING'].length +
    grouped['NICE TO SETTLE'].length;

  // Merge optional AI context-aware questions. They are questions only, never
  // requirements, and are deduplicated against deterministic questions.
  for (const aiQuestion of Array.isArray(aiQuestions) ? aiQuestions : []) {
    const questionText = String(aiQuestion?.question || '').trim();
    if (!questionText) continue;
    const normalizedQ = questionText.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!normalizedQ || seenQuestions.has(normalizedQ)) continue;

    const priority = PRIORITY_ORDER.includes(aiQuestion.priority)
      ? aiQuestion.priority
      : 'SCOPE-CHANGING';

    seenQuestions.add(normalizedQ);
    grouped[priority].push({
      id: `q-ai-${aiQuestion.id || normalizedQ.slice(0, 24)}`,
      requirementId: null,
      priority,
      sourceStatus: 'AI CONTEXT',
      topic: aiQuestion.topic || 'Context-aware clarification',
      quote: null,
      category: aiQuestion.category || 'context',
      question: questionText,
      generatedBy: 'ai-context',
    });
  }

  const finalTotal =
    grouped.BLOCKING.length +
    grouped['SCOPE-CHANGING'].length +
    grouped['NICE TO SETTLE'].length;

  return {
    ...grouped,
    total: finalTotal,
    deterministicTotal: total,
  };
}
