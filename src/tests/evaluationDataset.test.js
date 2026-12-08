import { describe, it, expect } from 'vitest';
import { analyzeClientRequest } from '../services/analyzeRequest.js';
import { DATASET } from '../../evaluation/dataset.js';

function matches(item, regex) {
  const haystack = [item.value, item.quote, item.explanation, item.decisionKey].filter(Boolean).join('\n');
  return regex.test(haystack);
}

describe('Manually reviewed evaluation dataset', () => {
  it('contains the three required samples plus at least 20 additional cases', () => {
    expect(DATASET.length).toBeGreaterThanOrEqual(23);
    expect(DATASET.filter((c) => c.reviewed).length).toBe(DATASET.length);
    for (const id of ['sample-classic-vague', 'sample-ecommerce', 'sample-clinic-dashboard']) {
      expect(DATASET.some((c) => c.id === id)).toBe(true);
    }
  });

  it('all hand-labelled expectations are satisfied by current output', () => {
    const misses = [];
    for (const testCase of DATASET) {
      const predicted = analyzeClientRequest(testCase.text).requirements;
      for (const expectation of testCase.expectations || []) {
        const hit = predicted.some(
          (item) => matches(item, expectation.match) && item.status === expectation.status
        );
        if (!hit) {
          misses.push(`${testCase.id}: ${expectation.label}`);
        }
      }
    }
    expect(misses).toEqual([]);
  });
});
