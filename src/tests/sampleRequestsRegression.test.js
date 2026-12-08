import { describe, it, expect } from 'vitest';
import { analyzeClientRequest } from '../services/analyzeRequest.js';
import { SAMPLE_REQUESTS } from '../data/sampleRequests.js';

const VALID_STATUSES = ['CONFIRMED', 'UNCLEAR', 'MISSING', 'EXCLUDED'];

function matches(item, regex) {
  return regex.test([item.value, item.quote, item.explanation, item.decisionKey].filter(Boolean).join('\n'));
}

function expectValidTruth(analysis, source) {
  expect(analysis.originalRequest).toBe(source);
  for (const item of analysis.requirements) {
    expect(VALID_STATUSES).toContain(item.status);
    expect(analysis.originalRequest.includes('\u0000')).toBe(false);
    if (item.status === 'CONFIRMED' || item.status === 'EXCLUDED') {
      expect(item.verified).toBe(true);
      expect(Number.isInteger(item.start)).toBe(true);
      expect(Number.isInteger(item.end)).toBe(true);
      expect(source.slice(item.start, item.end)).toBe(item.quote);
    }
    if (item.status === 'CONFIRMED') {
      // Confirmations must not have surviving Truth Guard failure markers.
      expect(item.truthGuardFailed).not.toBe(true);
    }
  }
  for (const warning of analysis.truthGuardWarnings) {
    expect(warning.reason).toBeTruthy();
  }
}

describe('Required sample request regression suite', () => {
  it('has exactly the three required BriefReady samples', () => {
    expect(SAMPLE_REQUESTS).toHaveLength(3);
  });

  it('Sample 1 — "Build a modern website quickly." keeps confirmed + vague + missing separate', () => {
    const request = SAMPLE_REQUESTS[0].text;
    expect(request).toBe('Build a modern website quickly.');

    const analysis = analyzeClientRequest(request);
    expectValidTruth(analysis, request);

    const confirmed = analysis.requirements.filter((i) => i.status === 'CONFIRMED');
    expect(confirmed.some((i) => matches(i, /website/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /modern website|quickly/i))).toBe(false);

    const unclear = analysis.requirements.filter((i) => i.status === 'UNCLEAR');
    expect(unclear.some((i) => matches(i, /modern website/i))).toBe(true);
    expect(unclear.some((i) => matches(i, /quickly/i))).toBe(true);
    expect(analysis.requirements.some((i) => i.status === 'MISSING')).toBe(true);
  });

  it('Sample 2 — e-commerce storefront extracts verified scope and corrects nothing by invention', () => {
    const request = SAMPLE_REQUESTS[1].text;
    const analysis = analyzeClientRequest(request);
    expectValidTruth(analysis, request);

    const confirmed = analysis.requirements.filter((i) => i.status === 'CONFIRMED');
    expect(confirmed.some((i) => matches(i, /e-commerce website/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /user login|login/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /registration/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /search/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /checkout/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /6 pages/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /4,500/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /November 15/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /photos/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /copy/i))).toBe(true);

    const unclear = analysis.requirements.filter((i) => i.status === 'UNCLEAR');
    expect(unclear.some((i) => matches(i, /sleek/i))).toBe(true);
    expect(unclear.some((i) => matches(i, /user-friendly/i))).toBe(true);

    // No invented integrations / payment amounts beyond what the request says.
    expect(confirmed.some((i) => matches(i, /PayPal/i))).toBe(false);
    expect(confirmed.some((i) => matches(i, /\$10,000/i))).toBe(false);
  });

  it('Sample 3 — clinic app & dashboard separates deliverables, features, platforms, vague wording', () => {
    const request = SAMPLE_REQUESTS[2].text;
    const analysis = analyzeClientRequest(request);
    expectValidTruth(analysis, request);

    const confirmed = analysis.requirements.filter((i) => i.status === 'CONFIRMED');
    expect(confirmed.some((i) => matches(i, /admin dashboard/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /mobile app/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /appointment booking/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /email notifications/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /PDF reports/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /iOS/i))).toBe(true);
    expect(confirmed.some((i) => matches(i, /Android/i))).toBe(true);

    const unclear = analysis.requirements.filter((i) => i.status === 'UNCLEAR');
    expect(unclear.some((i) => matches(i, /\bfast\b/i))).toBe(true);
    expect(unclear.some((i) => matches(i, /scalable/i))).toBe(true);
    expect(unclear.some((i) => matches(i, /professional/i))).toBe(true);
    expect(unclear.some((i) => matches(i, /ASAP/i))).toBe(true);
  });
});
