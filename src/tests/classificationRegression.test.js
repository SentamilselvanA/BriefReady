import { describe, it, expect } from 'vitest';
import { analyzeClientRequest } from '../services/analyzeRequest.js';

// Regression request from the AI-first bug report. The deterministic engine
// is the fallback path, so its classifications must already be correct here;
// the backend applies the same expectations to Groq output via Truth Guard
// and the second-pass verifier.
const TEXT =
  'I need a modern and attractive website for my online clothing store. The website should have user registration, login, product listings, a shopping cart and online payment. It should work smoothly on mobile phones and desktops. I want the website completed as quickly as possible. I will provide the product images, but I am not sure about the content. My budget is around ₹50,000.';

const result = analyzeClientRequest(TEXT);
const byStatus = (status) => result.requirements.filter((r) => r.status === status);
const confirmedValues = () => byStatus('CONFIRMED').map((r) => r.value);
const matchesSomething = (items, pattern) =>
  items.some((r) => pattern.test(r.value) || pattern.test(r.quote || ''));

describe('AI-first regression request classification', () => {
  it('confirms the explicit scope', () => {
    const confirmed = byStatus('CONFIRMED');
    expect(matchesSomething(confirmed, /clothing store/i)).toBe(true);
    expect(matchesSomething(confirmed, /registration/i)).toBe(true);
    expect(matchesSomething(confirmed, /login/i)).toBe(true);
    expect(matchesSomething(confirmed, /product listings/i)).toBe(true);
    expect(matchesSomething(confirmed, /shopping cart/i)).toBe(true);
    expect(matchesSomething(confirmed, /online payment|payment/i)).toBe(true);
    expect(matchesSomething(confirmed, /mobile/i)).toBe(true);
    expect(matchesSomething(confirmed, /desktop/i)).toBe(true);
    expect(matchesSomething(confirmed, /₹50,000/)).toBe(true);
    expect(matchesSomething(confirmed, /50,000/)).toBe(true);
    // Approximate budget keeps its approximate wording in value or quote.
    expect(matchesSomething(confirmed, /around/i)).toBe(true);
  });

  it('confirms client-provided images but never client-provided content', () => {
    const confirmed = byStatus('CONFIRMED');
    const images = confirmed.find((r) => /provide.*images/i.test(`${r.value} ${r.quote || ''}`));
    expect(images).toBeTruthy();

    const contentConfirmed = confirmed.filter((r) =>
      /provide.*content|content.*provid/i.test(`${r.value} ${r.quote || ''}`)
    );
    expect(contentConfirmed).toEqual([]);
    // "I am not sure about the content" is UNCLEAR, not a provision commitment.
    const unclear = byStatus('UNCLEAR');
    expect(matchesSomething(unclear, /not sure about the content/i)).toBe(true);
  });

  it('never confirms vague qualifiers (modern / attractive / quickly)', () => {
    const confirmed = byStatus('CONFIRMED');
    for (const item of confirmed) {
      expect(item.quote).not.toMatch(/\bquickly\b/i);
      expect(item.value).not.toMatch(/\bquickly\b/i);
    }
    const unclear = byStatus('UNCLEAR');
    expect(matchesSomething(unclear, /\bmodern\b/i)).toBe(true);
    expect(matchesSomething(unclear, /attractive/i)).toBe(true);
    expect(matchesSomething(unclear, /\bquickly\b/i)).toBe(true);
  });

  it('does not create an explicit confirmed developer responsibility from "I need a website"', () => {
    const confirmed = byStatus('CONFIRMED');
    const developerResp = confirmed.filter(
      (r) =>
        r.subType === 'developer_responsibility' ||
        (r.type === 'Responsibility' && /developer/i.test(r.value))
    );
    expect(developerResp).toEqual([]);
  });

  it('does not duplicate the same deliverable from the same evidence', () => {
    const deliverables = byStatus('CONFIRMED').filter((r) => r.type === 'Deliverable');
    expect(deliverables).toHaveLength(1);
    expect(deliverables[0].value).toMatch(/clothing/i);
    // No duplicate confirmed values overall.
    const values = confirmedValues().map((v) => v.toLowerCase().trim());
    expect(new Set(values).size).toBe(values.length);
  });

  it('marks the genuinely missing decisions as MISSING', () => {
    const missingKeys = byStatus('MISSING').map((r) => r.decisionKey);
    expect(missingKeys).toEqual(
      expect.arrayContaining([
        'pages_screens',
        'target_users',
        'design_expectations',
        'delivery_deadline',
        'content_ownership',
        'integrations',
        'definition_of_done',
      ])
    );
    // Budget is given (approximately), so it is not missing.
    expect(missingKeys).not.toContain('budget');
  });

  it('preserves the original request character-for-character', () => {
    expect(result.originalRequest).toBe(TEXT);
    for (const item of byStatus('CONFIRMED')) {
      expect(TEXT.slice(item.start, item.end)).toBe(item.quote);
    }
  });
});
