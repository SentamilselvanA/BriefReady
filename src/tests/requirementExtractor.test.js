import { describe, it, expect } from 'vitest';
import { extractRequirements } from '../services/requirementExtractor.js';
import { detectMissingDecisions } from '../services/missingDecisionDetector.js';
import { validateRequestInput, MAX_REQUEST_LENGTH } from '../utils/textUtils.js';

describe('validateRequestInput', () => {
  it('rejects empty or whitespace-only input with a helpful message', () => {
    expect(validateRequestInput('')).toEqual({
      valid: false,
      error: 'Please paste or enter a client project request before analysing.',
    });
    expect(validateRequestInput('   \n\t  ').valid).toBe(false);
  });

  it('rejects input exceeding MAX_REQUEST_LENGTH', () => {
    const huge = 'a'.repeat(MAX_REQUEST_LENGTH + 1);
    const res = validateRequestInput(huge);
    expect(res.valid).toBe(false);
    expect(res.error).toContain('character safety limit');
  });

  it('accepts valid client request text', () => {
    expect(validateRequestInput('Build a website with login.')).toEqual({
      valid: true,
      error: null,
    });
  });
});

describe('extractRequirements', () => {
  it('extracts clear requirements as CONFIRMED with exact quotes and character positions', () => {
    const text = 'Build a website with login and registration.';
    const items = extractRequirements(text);

    const values = items.map((i) => i.value);
    expect(values).toContain('Website');
    expect(values).toContain('User login / authentication');
    expect(values).toContain('User registration / sign-up');

    for (const item of items) {
      expect(item.status).toBe('CONFIRMED');
      expect(typeof item.quote).toBe('string');
      expect(text.slice(item.start, item.end)).toBe(item.quote);
    }
  });

  it('extracts dates, constraints, and responsibilities accurately without inventing items', () => {
    const text =
      'Need a React mobile app with 5 pages, budget is $3,000, deadline is June 15. We will provide all images and copy.';
    const items = extractRequirements(text);

    const types = items.map((i) => i.type);
    expect(types).toContain('Deliverable');
    expect(types).toContain('Constraint');
    expect(types).toContain('Date');
    expect(types).toContain('Responsibility');

    for (const item of items) {
      expect(text.slice(item.start, item.end)).toBe(item.quote);
    }
  });

  it('handles negated features as constraints rather than confirmed features', () => {
    const text = 'Build a website with no login needed.';
    const items = extractRequirements(text);

    const loginFeature = items.find(
      (i) => i.type === 'Feature' && /login/i.test(i.value)
    );
    expect(loginFeature).toBeUndefined();

    const excluded = items.find(
      (i) => i.type === 'Constraint' && /Excluded:/i.test(i.value)
    );
    expect(excluded).toBeDefined();
  });

  it('detects missing decisions when unstated and omits them when explicitly stated', () => {
    const sparse = 'Build a modern website quickly.';
    const sparseExtracted = extractRequirements(sparse);
    const missingSparse = detectMissingDecisions(sparse, sparseExtracted);
    const missingKeys = missingSparse.map((m) => m.decisionKey);

    expect(missingKeys).toContain('pages_screens');
    expect(missingKeys).toContain('required_features');
    expect(missingKeys).toContain('budget');
    expect(missingKeys).toContain('delivery_deadline');
    expect(missingKeys).toContain('content_ownership');
    expect(missingKeys).toContain('definition_of_done');

    const detailed =
      'Build a 5 pages website with login and contact form for small business shoppers on desktop and mobile. Budget is $5,000, due by August 20. We will provide copy and images. Uses Stripe and Figma brand guide. Completion means deployed to production with sign-off.';
    const detailedExtracted = extractRequirements(detailed);
    const missingDetailed = detectMissingDecisions(detailed, detailedExtracted);
    expect(missingDetailed).toHaveLength(0);
  });
});
