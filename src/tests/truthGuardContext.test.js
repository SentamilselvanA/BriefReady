import { describe, it, expect } from 'vitest';
import { runTruthGuard } from '../services/truthGuard.js';
import { verifyItemEvidence, locateQuoteSpan } from '../services/evidenceVerifier.js';

function item(overrides) {
  return {
    id: 'i1',
    type: 'Feature',
    value: 'Feature',
    status: 'CONFIRMED',
    quote: null,
    origin: 'auto',
    source: 'rules',
    ...overrides,
  };
}

describe('Truth Guard context verification', () => {
  it('locates quotes with exact, case-insensitive, and whitespace-normalized matching', () => {
    const source = 'Build a   Modern\nWebsite.';
    expect(locateQuoteSpan(source, 'Modern')).toMatchObject({ matchMode: 'exact' });
    expect(locateQuoteSpan(source, 'modern')).toMatchObject({ matchMode: 'case-insensitive' });
    expect(locateQuoteSpan(source, 'a Modern Website')).toMatchObject({
      matchMode: 'whitespace-normalized',
    });
    expect(locateQuoteSpan(source, 'Stripe checkout')).toBeNull();
  });

  it('downgrades confirmations whose evidence uses tentative language', () => {
    const text = 'We may need online payments.';
    const result = runTruthGuard(text, [
      item({ value: 'Online payments', quote: 'online payments' }),
    ]);

    expect(result.items[0].status).toBe('UNCLEAR');
    expect(result.items[0].verified).toBe(false);
    expect(result.items[0].truthGuardReason).toMatch(/tentative|conditional/i);
    expect(result.stats.downgraded).toBe(1);
  });

  it('downgrades confirmations whose evidence is conditional', () => {
    const text = 'If the budget allows, add analytics.';
    const result = runTruthGuard(text, [item({ value: 'Analytics', quote: 'add analytics' })]);

    expect(result.items[0].status).toBe('UNCLEAR');
    expect(result.items[0].truthGuardReason).toMatch(/tentative|conditional/i);
  });

  it('accepts explicit exclusions as EXCLUDED but rejects exclusions without negation', () => {
    const negated = runTruthGuard('Do not include a blog.', [
      item({ type: 'Constraint', value: 'Excluded: Blog', status: 'EXCLUDED', quote: 'blog' }),
    ]);
    expect(negated.items[0].status).toBe('EXCLUDED');
    expect(negated.items[0].verified).toBe(true);

    const unsupported = runTruthGuard('Include a blog.', [
      item({ type: 'Constraint', value: 'Excluded: Blog', status: 'EXCLUDED', quote: 'blog' }),
    ]);
    expect(unsupported.items[0].status).toBe('UNCLEAR');
    expect(unsupported.items[0].verified).toBe(false);
  });

  it('downgrades a confirmation when the evidence is negated', () => {
    const text = 'Do not include a blog.';
    const result = runTruthGuard(text, [item({ value: 'Blog', quote: 'blog' })]);

    expect(result.items[0].status).toBe('UNCLEAR');
    expect(result.items[0].truthGuardReason).toMatch(/negated|excluded/i);
  });

  it('detects a contradiction between confirmed and excluded scope', () => {
    const text = 'Add search. Do not add search.';
    const result = runTruthGuard(text, [
      item({ id: 'c1', value: 'Search', action: 'add', object: 'search', quote: 'Add search' }),
      item({
        id: 'e1',
        type: 'Constraint',
        value: 'Excluded: search',
        action: 'add',
        object: 'search',
        status: 'EXCLUDED',
        quote: 'Do not add search',
      }),
    ]);

    expect(result.contradictions.length).toBeGreaterThan(0);
    const confirmed = result.items.find((i) => i.id === 'c1');
    expect(confirmed.status).toBe('UNCLEAR');
    expect(confirmed.truthGuardReason).toMatch(/both confirms and excludes/i);
  });

  it('never upgrades an UNCLEAR item even when its quote exists', () => {
    const text = 'Build a modern website.';
    const result = runTruthGuard(text, [
      item({ value: 'Modern', status: 'UNCLEAR', quote: 'modern' }),
    ]);

    expect(result.items[0].status).toBe('UNCLEAR');
    expect(result.items[0].verified).toBe(false);
    expect(result.stats.checked).toBe(0);
  });

  it('calculates evidence coordinates programmatically and ignores fabricated offsets', () => {
    const text = 'Build a website with login.';
    const verified = verifyItemEvidence(text, {
      ...item({ value: 'Website', quote: 'website', start: 500, end: 999 }),
      status: 'CONFIRMED',
    });

    expect(verified.span).toMatchObject({ start: 8, end: 15 });
    expect(verified.verified).toBe(true);
  });
});
