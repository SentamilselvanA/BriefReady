const PRIORITY_ORDER = ['BLOCKING', 'SCOPE-CHANGING', 'NICE TO SETTLE'];

/**
 * Generates deduplicated, natural client clarification questions grouped into
 * BLOCKING, SCOPE-CHANGING, and NICE TO SETTLE from UNCLEAR and MISSING items.
 * @param {Array<object>} requirements
 * @returns {{ BLOCKING: Array<object>, 'SCOPE-CHANGING': Array<object>, 'NICE TO SETTLE': Array<object>, total: number }}
 */
export function generateClientQuestions(requirements = []) {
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

  return {
    ...grouped,
    total,
  };
}
