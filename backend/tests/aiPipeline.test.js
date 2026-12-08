import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../services/groqService.js', () => ({
  structuredCompletionWithFallback: vi.fn(),
  createStructuredCompletion: vi.fn(),
}));

const { structuredCompletionWithFallback } = await import('../services/groqService.js');
const { createApp } = await import('../app.js');
const { AppError, ERROR_CODES } = await import('../utils/errorMapper.js');

const baseConfig = {
  groqApiKey: 'test-key',
  primaryModel: 'openai/gpt-oss-120b',
  fallbackModel: 'openai/gpt-oss-20b',
  allowedOrigins: ['http://localhost:5173'],
  rateLimitWindowMs: 60_000,
  rateLimitMax: 100,
  groqTimeoutMs: 5000,
};

function aiPayload(overrides = {}) {
  return {
    requirements: [],
    vagueTerms: [],
    missingDecisions: [],
    excludedRequirements: [],
    responsibilities: [],
    contradictions: [],
    clarificationQuestions: [],
    ...overrides,
  };
}

describe('AI analysis pipeline', () => {
  beforeEach(() => {
    structuredCompletionWithFallback.mockReset();
  });

  it('keeps a valid AI requirement confirmed and downgrades a fabricated quote', async () => {
    const text = 'Build a website with user login.';
    structuredCompletionWithFallback.mockResolvedValue({
      model: 'openai/gpt-oss-120b',
      attempts: [],
      data: aiPayload({
        requirements: [
          {
            id: 'r1',
            name: 'User login',
            category: 'feature',
            actor: 'user',
            action: 'log in',
            object: 'account',
            status: 'confirmed',
            evidenceQuote: 'user login',
            reason: 'Explicitly requested.',
            priority: 'blocking',
          },
          {
            id: 'r2',
            name: 'Stripe checkout',
            category: 'feature',
            actor: 'customer',
            action: 'pay',
            object: 'order',
            status: 'confirmed',
            evidenceQuote: 'Stripe checkout',
            reason: 'Payment.',
            priority: 'blocking',
          },
        ],
      }),
    });

    const app = createApp(baseConfig);
    const res = await request(app).post('/api/analyze').send({ text }).expect(200);

    expect(res.body.meta.engine).toBe('ai');
    const login = res.body.requirements.find((r) => /user login/i.test(r.value));
    const stripe = res.body.requirements.find((r) => /Stripe checkout/i.test(r.value));

    expect(login.status).toBe('CONFIRMED');
    expect(login.verified).toBe(true);
    expect(text.slice(login.start, login.end)).toBe(login.quote);

    expect(stripe.status).toBe('UNCLEAR');
    expect(stripe.verified).toBe(false);
    expect(stripe.needsReview).toBe(true);
    expect(stripe.truthGuardFailed).toBe(true);
  });

  it('downgrades AI confirmations whose evidence is tentative', async () => {
    const text = 'We may need online payments.';
    structuredCompletionWithFallback.mockResolvedValue({
      model: 'openai/gpt-oss-120b',
      attempts: [],
      data: aiPayload({
        requirements: [
          {
            id: 'r1',
            name: 'Online payments',
            category: 'feature',
            actor: 'customer',
            action: 'pay',
            object: 'order',
            status: 'confirmed',
            evidenceQuote: 'online payments',
            reason: '',
            priority: 'blocking',
          },
        ],
      }),
    });

    const app = createApp(baseConfig);
    const res = await request(app).post('/api/analyze').send({ text }).expect(200);
    const payment = res.body.requirements.find((r) => /Online payments/i.test(r.value));

    expect(payment.status).toBe('UNCLEAR');
    expect(payment.verified).toBe(false);
    expect(payment.truthGuardReason).toMatch(/tentative|conditional/i);
  });

  it('falls back safely when the AI response fails schema validation', async () => {
    structuredCompletionWithFallback.mockResolvedValue({
      model: 'openai/gpt-oss-120b',
      attempts: [],
      data: { requirements: [{ name: 'Bad shape' }] },
    });

    const app = createApp(baseConfig);
    const res = await request(app).post('/api/analyze').send({ text: 'Build a website.' }).expect(200);

    expect(res.body.meta.engine).toBe('fallback');
    expect(res.body.meta.fallbackReason).toBe(ERROR_CODES.SCHEMA);
    expect(res.body.meta.aiSucceeded).toBe(false);
  });

  it('falls back safely when the provider rejects credentials', async () => {
    structuredCompletionWithFallback.mockRejectedValue(
      new AppError(ERROR_CODES.AUTH, 502, 'bad key')
    );

    const app = createApp(baseConfig);
    const res = await request(app).post('/api/analyze').send({ text: 'Build a website.' }).expect(200);

    expect(res.body.meta.engine).toBe('fallback');
    expect(res.body.meta.fallbackReason).toBe(ERROR_CODES.AUTH);
    expect(JSON.stringify(res.body)).not.toContain('bad key');
  });

  it('verifies reply evidence against the reply text and preserves confirmed items', async () => {
    structuredCompletionWithFallback.mockResolvedValue({
      model: 'openai/gpt-oss-120b',
      attempts: [],
      data: {
        answers: [
          {
            requirementId: 'm1',
            status: 'confirmed',
            value: 'Budget: $3,000',
            evidenceQuote: '$3,000',
            reason: 'Explicit budget.',
          },
        ],
        newRequirements: [],
        ambiguousNotes: [],
      },
    });

    const requirements = [
      {
        id: 'c1',
        type: 'Deliverable',
        value: 'Website',
        status: 'CONFIRMED',
        quote: 'website',
        priority: 'BLOCKING',
        verified: true,
      },
      {
        id: 'm1',
        type: 'Missing Decision',
        value: 'Budget',
        status: 'MISSING',
        decisionKey: 'budget',
        quote: null,
        priority: 'BLOCKING',
      },
    ];

    const app = createApp(baseConfig);
    const res = await request(app)
      .post('/api/analyze/reply')
      .send({ replyText: 'Budget is $3,000.', requirements })
      .expect(200);

    const confirmed = res.body.updatedRequirements.find((r) => r.id === 'c1');
    const budget = res.body.updatedRequirements.find((r) => r.id === 'm1');

    expect(confirmed.status).toBe('CONFIRMED');
    expect(confirmed.verified).toBe(true);
    expect(budget.status).toBe('CONFIRMED');
    expect(budget.origin).toBe('reply-loop');
    expect(budget.replyQuote).toBe('$3,000');
    expect(budget.verified).toBe(true);
  });

  it('keeps a hedged reply answer unclear', async () => {
    structuredCompletionWithFallback.mockResolvedValue({
      model: 'openai/gpt-oss-120b',
      attempts: [],
      data: {
        answers: [
          {
            requirementId: 'm1',
            status: 'confirmed',
            value: 'Budget: maybe $3,000',
            evidenceQuote: 'maybe $3,000',
            reason: '',
          },
        ],
        newRequirements: [],
        ambiguousNotes: [],
      },
    });

    const requirements = [
      {
        id: 'm1',
        type: 'Missing Decision',
        value: 'Budget',
        status: 'MISSING',
        decisionKey: 'budget',
        quote: null,
        priority: 'BLOCKING',
      },
    ];

    const app = createApp(baseConfig);
    const res = await request(app)
      .post('/api/analyze/reply')
      .send({ replyText: 'Budget is maybe $3,000.', requirements })
      .expect(200);

    expect(res.body.updatedRequirements[0].status).toBe('UNCLEAR');
    expect(res.body.ambiguousNotes.length).toBeGreaterThan(0);
  });
});
