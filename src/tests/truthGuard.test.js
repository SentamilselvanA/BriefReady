import { describe, it, expect } from 'vitest';
import { runTruthGuard } from '../services/truthGuard.js';
import { generateProjectBrief } from '../services/briefGenerator.js';

describe('Truth Guard', () => {
  it('verifies valid CONFIRMED items whose quote matches originalText at [start, end]', () => {
    const original = 'Build a website with login.';
    const items = [
      {
        id: '1',
        type: 'Deliverable',
        value: 'Website',
        status: 'CONFIRMED',
        quote: 'website',
        start: 8,
        end: 15,
        origin: 'auto',
      },
      {
        id: '2',
        type: 'Feature',
        value: 'User login',
        status: 'CONFIRMED',
        quote: 'login',
        start: 21,
        end: 26,
        origin: 'auto',
      },
    ];

    const result = runTruthGuard(original, items);
    expect(result.warnings).toHaveLength(0);
    expect(result.stats).toEqual({ checked: 2, passed: 2, downgraded: 0, needsReview: 0 });
    expect(result.items.every((i) => i.status === 'CONFIRMED' && i.verified === true)).toBe(true);
  });

  it('allows whitespace normalization when matching quotes', () => {
    const original = 'Build a   website\nwith login.';
    const items = [
      {
        id: '1',
        type: 'Deliverable',
        value: 'Website with login',
        status: 'CONFIRMED',
        quote: 'website with login',
        start: 10,
        end: 28,
        origin: 'auto',
      },
    ];

    const result = runTruthGuard(original, items);
    expect(result.warnings).toHaveLength(0);
    expect(result.items[0].verified).toBe(true);
    expect(result.items[0].truthGuardMatchMode).toBe('whitespace-normalized');
  });

  it('automatically downgrades CONFIRMED items with fabricated or mismatched quotes to UNCLEAR', () => {
    const original = 'Build a modern website quickly.';
    const items = [
      {
        id: 'valid-1',
        type: 'Deliverable',
        value: 'Website',
        status: 'CONFIRMED',
        quote: 'website',
        start: 15,
        end: 22,
      },
      {
        id: 'fake-1',
        type: 'Feature',
        value: 'E-commerce payments',
        status: 'CONFIRMED',
        quote: 'Stripe checkout',
        start: 0,
        end: 15,
      },
      {
        id: 'fake-2',
        type: 'Date',
        value: 'Deadline',
        status: 'CONFIRMED',
        quote: 'next Friday',
        start: -1,
        end: 500,
      },
    ];

    const result = runTruthGuard(original, items);
    expect(result.stats).toEqual({ checked: 3, passed: 1, downgraded: 2, needsReview: 2 });
    expect(result.warnings).toHaveLength(2);

    const valid = result.items.find((i) => i.id === 'valid-1');
    const fake1 = result.items.find((i) => i.id === 'fake-1');
    const fake2 = result.items.find((i) => i.id === 'fake-2');

    expect(valid.status).toBe('CONFIRMED');
    expect(valid.verified).toBe(true);

    expect(fake1.status).toBe('UNCLEAR');
    expect(fake1.verified).toBe(false);
    expect(fake1.truthGuardFailed).toBe(true);

    expect(fake2.status).toBe('UNCLEAR');
    expect(fake2.verified).toBe(false);
    expect(fake2.truthGuardFailed).toBe(true);
  });

  it('ensures generateProjectBrief excludes unverified CONFIRMED items', () => {
    const items = [
      {
        id: 'v1',
        type: 'Deliverable',
        value: 'Website',
        status: 'CONFIRMED',
        quote: 'website',
        verified: true,
      },
      {
        id: 'u1',
        type: 'Feature',
        value: 'Invented Feature',
        status: 'CONFIRMED',
        quote: 'invented',
        verified: false,
      },
      {
        id: 'm1',
        type: 'Missing Decision',
        value: 'Budget',
        status: 'MISSING',
        verified: false,
      },
    ];

    const brief = generateProjectBrief(items);
    expect(brief.confirmedDeliverables).toHaveLength(1);
    expect(brief.confirmedFeatures).toHaveLength(0);
    expect(brief.missingDecisions).toContain('Budget: To be confirmed');
  });
});
