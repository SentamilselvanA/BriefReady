/**
 * Deterministic evaluation runner. It measures the rule-based engine against
 * hand-labelled expectations. No accuracy number is hard-coded; every metric is
 * computed from actual output. When GROQ_API_KEY is configured, run an
 * equivalent AI-mode evaluation (documented in evaluation/README.md); this
 * runner intentionally measures the reproducible deterministic baseline.
 *
 * Metric definitions:
 * - precision: predicted CONFIRMED items matching a hand-labelled CONFIRMED
 *   expectation / total predicted CONFIRMED items. `scorablePrecision` also
 *   reports matching predictions across all scorable statuses.
 * - recall: labelled expectations satisfied by some predicted item with the
 *   same status / all labelled expectations.
 * - classificationAccuracy: labelled expectations for which a matching
 *   predicted item exists, and its status equals the expected status /
 *   labelled expectations for which any matching predicted item exists.
 *   (Expected items with no match at all are also reported as recall misses.)
 * - evidenceAccuracy: CONFIRMED/EXCLUDED predictions whose `quote` can be
 *   reproduced from the original request at integer [start, end] offsets /
 *   total CONFIRMED/EXCLUDED predictions.
 * - unsupportedConfirmationRate: CONFIRMED predictions lacking locatable
 *   verbatim evidence / total CONFIRMED predictions. Truth Guard is intended
 *   to hold this at zero. `unlabelledConfirmationRate` additionally reports
 *   correctly quoted confirmations not matching a labelled confirmed item.
 */
import { analyzeClientRequest } from '../src/services/analyzeRequest.js';
import { DATASET } from './dataset.js';

function matches(item, regex) {
  const haystack = [item.value, item.quote, item.explanation, item.decisionKey]
    .filter(Boolean)
    .join('\n');
  return regex.test(haystack);
}

function locatable(source, item) {
  if (item.status !== 'CONFIRMED' && item.status !== 'EXCLUDED') return false;
  if (typeof item.quote !== 'string' || !item.quote.trim()) return false;
  if (!Number.isInteger(item.start) || !Number.isInteger(item.end)) return false;
  if (item.start < 0 || item.end > source.length || item.start >= item.end) return false;
  return source.slice(item.start, item.end) === item.quote;
}

function pct(numerator, denominator) {
  return denominator === 0 ? null : numerator / denominator;
}

const results = [];
const totals = {
  expected: 0,
  recallHits: 0,
  matchingPredictions: 0,
  correctlyClassifiedExpected: 0,
  correctlyClassifiedMatchableExpected: 0,
  matchableExpected: 0,
  predictedScorable: 0,
  precisionHits: 0,
  acceptedPredictions: 0,
  evidenceValid: 0,
  confirmedPredictions: 0,
  unsupportedConfirmed: 0,
  confirmedMatchingLabelled: 0,
};

for (const testCase of DATASET) {
  const analysis = analyzeClientRequest(testCase.text);
  const predicted = analysis.requirements;
  const expectations = testCase.expectations || [];

  // Predictions considered when scoring precision. Vague-term annotations are
  // diagnostic; separate verified/unverified extras are intentionally counted.
  const scorable = predicted.filter((item) => item.type !== 'Vague Term');

  const caseSatisfied = [];
  let caseClassified = 0;
  let caseMatchable = 0;

  for (const expectation of expectations) {
    totals.expected += 1;
    const matches_ = predicted.filter((item) => matches(item, expectation.match));
    const statusMatch = matches_.find((item) => item.status === expectation.status);
    if (statusMatch) {
      totals.recallHits += 1;
      caseSatisfied.push(expectation.label);
    }
    if (matches_.length > 0) {
      caseMatchable += 1;
      totals.matchableExpected += 1;
      if (statusMatch) {
        caseClassified += 1;
        totals.correctlyClassifiedMatchableExpected += 1;
      }
    }
    if (statusMatch) totals.correctlyClassifiedExpected += 1;
  }

  for (const item of scorable) {
    totals.predictedScorable += 1;
    const correct = expectations.some(
      (expectation) =>
        expectation.status === item.status && matches(item, expectation.match)
    );
    if (correct) totals.precisionHits += 1;

    if (item.status === 'CONFIRMED') {
      totals.confirmedPredictions += 1;
      if (!locatable(testCase.text, item)) totals.unsupportedConfirmed += 1;
      const matchesLabelledConfirmed = expectations.some(
        (e) => e.status === 'CONFIRMED' && matches(item, e.match)
      );
      if (matchesLabelledConfirmed) totals.confirmedMatchingLabelled += 1;
    }
  }

  for (const item of predicted.filter(
    (i) => i.status === 'CONFIRMED' || i.status === 'EXCLUDED'
  )) {
    totals.acceptedPredictions += 1;
    if (locatable(testCase.text, item)) totals.evidenceValid += 1;
  }

  results.push({
    id: testCase.id,
    name: testCase.name,
    satisfied: caseSatisfied,
    expectedCount: expectations.length,
    predictedCount: predicted.length,
    confirmedCount: predicted.filter((i) => i.status === 'CONFIRMED').length,
    unclearCount: predicted.filter((i) => i.status === 'UNCLEAR').length,
    missingCount: predicted.filter((i) => i.status === 'MISSING').length,
    excludedCount: predicted.filter((i) => i.status === 'EXCLUDED').length,
    truthGuardWarnings: analysis.truthGuardWarnings.length,
    caseMatchable,
    caseClassified,
  });
}

const metrics = {
  // Primary "precision": among CONFIRMED predictions, how many match a
  // hand-labelled CONFIRMED expectation. Because expectations are targeted
  // rather than exhaustive, `unlabelledConfirmationRate` is reported separately.
  precision: pct(totals.confirmedMatchingLabelled, totals.confirmedPredictions),
  scorablePrecision: pct(totals.precisionHits, totals.predictedScorable),
  recall: pct(totals.recallHits, totals.expected),
  classificationAccuracy: pct(
    totals.correctlyClassifiedExpected,
    totals.expected
  ),
  // Conditional classification accuracy: correct status whenever some matching
  // prediction exists. Expected items with no match are counted in recall miss.
  classificationAccuracyWhenMatched: pct(
    totals.correctlyClassifiedMatchableExpected,
    totals.matchableExpected
  ),
  evidenceAccuracy: pct(totals.evidenceValid, totals.acceptedPredictions),
  unsupportedConfirmationRate: pct(
    totals.unsupportedConfirmed,
    totals.confirmedPredictions
  ),
  unlabelledConfirmationRate: pct(
    totals.confirmedPredictions - totals.confirmedMatchingLabelled,
    totals.confirmedPredictions
  ),
};

const output = {
  runner: 'deterministic',
  datasetCases: DATASET.length,
  casesReviewed: DATASET.filter((c) => c.reviewed).length,
  generatedAt: new Date().toISOString(),
  totals,
  metrics,
  results,
};

console.log(JSON.stringify(output, null, 2));
