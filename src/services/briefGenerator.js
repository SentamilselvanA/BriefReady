/**
 * Generates a structured, editable project brief using ONLY Truth Guard-verified
 * CONFIRMED requirements for confirmed sections. All unresolved or missing items
 * remain explicitly marked as "To be confirmed".
 *
 * @param {Array<object>} requirements
 * @param {object} existingEdits - optional map of section keys -> { value, origin: 'user' }
 * @returns {object}
 */
export function generateProjectBrief(requirements = [], existingEdits = {}) {
  const verifiedConfirmed = requirements.filter(
    (item) => item.status === 'CONFIRMED' && item.verified === true
  );
  const verifiedExcluded = requirements.filter(
    (item) => item.status === 'EXCLUDED' && item.verified === true
  );
  const unclearItems = requirements.filter((item) => item.status === 'UNCLEAR');
  const missingItems = requirements.filter((item) => item.status === 'MISSING');

  const deliverables = verifiedConfirmed
    .filter((i) => i.type === 'Deliverable')
    .map((i) => `${i.value} (Evidence: "${i.quote}")`);

  const features = verifiedConfirmed
    .filter((i) => i.type === 'Feature')
    .map((i) => `${i.value} (Evidence: "${i.quote}")`);

  const constraints = [
    ...verifiedConfirmed
      .filter((i) => i.type === 'Constraint')
      .map((i) => `${i.value} (Evidence: "${i.quote}")`),
    ...verifiedExcluded.map(
      (i) => `${i.value} — do NOT build this (Evidence: "${i.quote}")`
    ),
  ];

  const deadlines = verifiedConfirmed
    .filter((i) => i.type === 'Date')
    .map((i) => `${i.quote}`);

  const responsibilities = verifiedConfirmed
    .filter((i) => i.type === 'Responsibility')
    .map((i) => `${i.value} (Evidence: "${i.quote}")`);

  const primaryDeliverable = verifiedConfirmed.find((i) => i.type === 'Deliverable');
  const autoTitle = primaryDeliverable
    ? `${primaryDeliverable.value} Project Brief (Draft)`
    : 'Project Brief (Draft — Scope To Be Confirmed)';

  const autoObjective =
    deliverables.length > 0
      ? `Deliver ${verifiedConfirmed
          .filter((i) => i.type === 'Deliverable')
          .map((i) => i.value.toLowerCase())
          .join(', ')} based strictly on confirmed client specifications; resolve ${unclearItems.length + missingItems.length} open item(s) before development begins.`
      : 'To be confirmed — no verified deliverable has been confirmed yet.';

  const completionDecision = verifiedConfirmed.find(
    (i) => i.decisionKey === 'definition_of_done' || /completion|acceptance|deployed|handoff/i.test(i.value)
  );
  const autoCompletion = completionDecision
    ? `${completionDecision.value} (Evidence: "${completionDecision.quote}")`
    : 'To be confirmed';

  const autoSections = {
    title: autoTitle,
    objective: autoObjective,
    confirmedDeliverables: deliverables,
    confirmedFeatures: features,
    confirmedConstraints: constraints,
    confirmedDeadlines: deadlines,
    responsibilities,
    unclearRequirements: unclearItems.map(
      (i) => `${i.value}${i.quote ? ` ("${i.quote}")` : ''} — ${i.clarificationNeeded || i.explanation}`
    ),
    missingDecisions: missingItems.map((i) => `${i.value}: To be confirmed`),
    definitionOfCompletion: autoCompletion,
  };

  // Preserve user-edited sections while keeping automatic sections synced
  const sectionOrigin = {};
  const merged = {};

  for (const [key, autoVal] of Object.entries(autoSections)) {
    if (existingEdits[key] && existingEdits[key].origin === 'user') {
      merged[key] = existingEdits[key].value;
      sectionOrigin[key] = 'user';
    } else {
      merged[key] = autoVal;
      sectionOrigin[key] = 'auto';
    }
  }

  return {
    ...merged,
    sectionOrigin,
    verifiedConfirmedCount: verifiedConfirmed.length,
    excludedCount: verifiedExcluded.length,
    unresolvedCount: unclearItems.length + missingItems.length,
  };
}
