import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../services/groqService.js', () => ({
  structuredCompletionWithFallback: vi.fn(),
  createStructuredCompletion: vi.fn(),
}));

const { structuredCompletionWithFallback } = await import('../services/groqService.js');
const { createApp } = await import('../app.js');
const { AppError, ERROR_CODES } = await import('../utils/errorMapper.js');
const { analyzeWithAI } = await import('../services/requirementAnalyzer.js');
const { SAMPLE_REQUESTS } = await import('../../src/data/sampleRequests.js');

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

  it('waits for Groq, reports stages in order, and does not merge rule-based items', async () => {
    const text = 'Build a website with user login and a blog.';
    const stages = [];
    structuredCompletionWithFallback.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      return {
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
          ],
        }),
      };
    });

    const startedAt = Date.now();
    const result = await analyzeWithAI({
      text,
      apiKey: 'test-key',
      primaryModel: 'openai/gpt-oss-120b',
      fallbackModel: 'openai/gpt-oss-20b',
      timeoutMs: 5000,
      onStage: (stage) => stages.push(stage),
    });

    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(35);
    const expectedOrder = [
      'groq_started',
      'groq_response_received',
      'ai_parsed',
      'truth_guard_completed',
      'second_pass_completed',
      'brief_prepared',
    ];
    let lastIndex = -1;
    for (const stage of expectedOrder) {
      const index = stages.indexOf(stage);
      expect(index, stage).toBeGreaterThan(lastIndex);
      lastIndex = index;
    }

    expect(result.meta.engine).toBe('ai');
    expect(result.meta.groqCalled).toBe(true);
    expect(result.meta.aiDurationMs).toBeGreaterThanOrEqual(35);
    expect(result.meta.secondPass.ran).toBe(true);
    expect(result.meta.secondPass.mode).toBe('deterministic-second-pass');
    expect(result.meta.aiSecondPass).toBe(false);
    expect(result.meta.truthGuard.checked).toBe(1);

    // AI extraction is primary: no rule-based blog/website items are merged in.
    const nonMissing = result.requirements.filter((r) => r.status !== 'MISSING');
    expect(nonMissing).toHaveLength(1);
    expect(nonMissing[0].origin).toBe('ai');
  });

  it('falls back with an explicit reason when Groq times out', async () => {
    const timeoutError = new AppError(ERROR_CODES.TIMEOUT, 504, 'slow');
    timeoutError.attempts = [
      { model: 'openai/gpt-oss-120b', code: 'AI_TIMEOUT', failureKind: 'timeout' },
    ];
    structuredCompletionWithFallback.mockRejectedValue(timeoutError);

    const app = createApp(baseConfig);
    const res = await request(app)
      .post('/api/analyze')
      .send({ text: 'Build a website with login.' })
      .expect(200);

    expect(res.body.meta.engine).toBe('fallback');
    expect(res.body.meta.fallbackReason).toBe('AI_TIMEOUT');
    expect(res.body.meta.groqCalled).toBe(true);
    expect(res.body.meta.fallbackUsed).toBe(true);
    expect(res.body.meta.secondPass.ran).toBe(false);
  });

  it('falls back when Groq returns an empty extraction', async () => {
    structuredCompletionWithFallback.mockResolvedValue({
      model: 'openai/gpt-oss-120b',
      attempts: [],
      data: aiPayload(),
    });

    const app = createApp(baseConfig);
    const res = await request(app)
      .post('/api/analyze')
      .send({ text: 'Build a website.' })
      .expect(200);

    expect(res.body.meta.engine).toBe('fallback');
    expect(res.body.meta.fallbackReason).toBe('AI_MALFORMED_RESPONSE');
    expect(res.body.meta.aiSucceeded).toBe(false);
  });

  it('enforces the regression classifications on a misbehaving AI response', async () => {
    const text =
      'I need a modern and attractive website for my online clothing store. The website should have user registration, login, product listings, a shopping cart and online payment. It should work smoothly on mobile phones and desktops. I want the website completed as quickly as possible. I will provide the product images, but I am not sure about the content. My budget is around ₹50,000.';
    let counter = 0;
    const req = (name, category, quote) => ({
      id: `r${(counter += 1)}`,
      name,
      category,
      actor: 'user',
      action: 'use',
      object: 'website',
      status: 'confirmed',
      evidenceQuote: quote,
      reason: '',
      priority: 'blocking',
    });

    structuredCompletionWithFallback.mockResolvedValue({
      model: 'openai/gpt-oss-120b',
      attempts: [],
      data: aiPayload({
        requirements: [
          req('Online clothing store website', 'deliverable', 'online clothing store'),
          req('Product listings', 'feature', 'product listings'),
          req('Product listings', 'feature', 'product listings'),
          req('User registration', 'feature', 'user registration'),
          req('User login', 'feature', 'login'),
          req('Shopping cart', 'feature', 'shopping cart'),
          req('Online payment', 'feature', 'online payment'),
          req('Responsive mobile and desktop', 'technical_constraint', 'mobile phones and desktops'),
          req('Budget around ₹50,000', 'numeric_constraint', 'around ₹50,000'),
          req('Complete website as quickly as possible', 'numeric_constraint', 'as quickly as possible'),
        ],
        responsibilities: [
          {
            actor: 'client',
            responsibilityType: 'asset_owner',
            description: 'Provide product images',
            quote: 'I will provide the product images',
            status: 'confirmed',
          },
          {
            actor: 'client',
            responsibilityType: 'client',
            description: 'Provide website content',
            quote: 'I am not sure about the content',
            status: 'confirmed',
          },
          {
            actor: 'developer',
            responsibilityType: 'developer',
            description: 'Build the website',
            quote: 'I need a modern and attractive website for my online clothing store.',
            status: 'confirmed',
          },
        ],
      }),
    });

    const app = createApp(baseConfig);
    const res = await request(app).post('/api/analyze').send({ text }).expect(200);
    const reqs = res.body.requirements;
    const confirmed = reqs.filter((r) => r.status === 'CONFIRMED');

    // "quickly" is never CONFIRMED; the duplicate product listing is consolidated.
    expect(confirmed.some((r) => /quickly/i.test(`${r.value} ${r.quote}`))).toBe(false);
    expect(reqs.find((r) => /quickly/i.test(r.value))?.status).toBe('UNCLEAR');
    expect(confirmed.filter((r) => /product listings/i.test(r.value))).toHaveLength(1);

    // Uncertain content provision is never rewritten as confirmed provision.
    const contentResp = reqs.find(
      (r) => r.type === 'Responsibility' && /content/i.test(r.value)
    );
    expect(contentResp).toBeTruthy();
    expect(contentResp.status).not.toBe('CONFIRMED');
    expect(contentResp.value).toMatch(/uncertain/i);
    expect(contentResp.needsReview).toBe(true);

    // Inferred developer responsibility is downgraded and flagged.
    const devResp = reqs.find(
      (r) => r.type === 'Responsibility' && /developer/i.test(r.value)
    );
    expect(devResp.status).toBe('UNCLEAR');
    expect(devResp.needsReview).toBe(true);
    expect(devResp.inferredResponsibility).toBe(true);

    // Explicit client image provision stays confirmed.
    expect(confirmed.some((r) => /images/i.test(r.value))).toBe(true);

    // Accurate metadata: Truth Guard actually checked 13 items (not summed
    // across engines); deterministic second pass ran and downgraded items.
    expect(res.body.meta.truthGuard.checked).toBe(13);
    expect(res.body.meta.secondPass.ran).toBe(true);
    expect(res.body.meta.secondPass.mode).toBe('deterministic-second-pass');
    expect(res.body.meta.secondPass.duplicatesRemoved).toBeGreaterThanOrEqual(1);
    expect(res.body.meta.secondPass.downgraded).toBeGreaterThanOrEqual(3);
    expect(res.body.meta.aiSecondPass).toBe(false);
  });

  it('never confirms an explicitly negated requirement', async () => {
    structuredCompletionWithFallback.mockResolvedValue({
      model: 'openai/gpt-oss-120b',
      attempts: [],
      data: aiPayload({
        requirements: [
          {
            id: 'r1',
            name: 'Blog',
            category: 'feature',
            actor: 'user',
            action: 'read',
            object: 'blog',
            status: 'confirmed',
            evidenceQuote: 'Do not build a blog',
            reason: '',
            priority: 'blocking',
          },
        ],
      }),
    });

    const app = createApp(baseConfig);
    const res = await request(app)
      .post('/api/analyze')
      .send({ text: 'Build a website. Do not build a blog.' })
      .expect(200);

    const blog = res.body.requirements.find((r) => /blog/i.test(r.value));
    expect(blog).toBeTruthy();
    expect(blog.status).not.toBe('CONFIRMED');
  });

  it('streams stage events and finishes with the completed analysis', async () => {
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
            reason: '',
            priority: 'blocking',
          },
        ],
      }),
    });

    const app = createApp(baseConfig);
    const res = await request(app)
      .post('/api/analyze/stream')
      .send({ text: 'Build a website with user login.' })
      .expect(200);

    expect(res.headers['content-type']).toContain('text/event-stream');
    expect(res.text).toContain('"stage":"groq_started"');
    expect(res.text).toContain('"stage":"truth_guard_completed"');
    expect(res.text).toContain('"stage":"second_pass_completed"');
    const finalLine = res.text
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.startsWith('data:') && line.includes('"type":"final"'));
    expect(finalLine).toBeTruthy();
    const finalEvent = JSON.parse(finalLine.slice(5).trim());
    expect(finalEvent.result.meta.engine).toBe('ai');
    expect(finalEvent.result.meta.model).toBe('openai/gpt-oss-120b');
  });

  it('returns labelled fallback analysis for all three sample requests', async () => {
    const app = createApp({ ...baseConfig, groqApiKey: '' });
    for (const sample of SAMPLE_REQUESTS) {
      const res = await request(app)
        .post('/api/analyze')
        .send({ text: sample.text })
        .expect(200);
      expect(res.body.meta.engine).toBe('fallback');
      expect(res.body.meta.fallbackUsed).toBe(true);
      expect(res.body.originalRequest).toBe(sample.text);
      expect(res.body.requirements.length).toBeGreaterThan(0);
    }
  });
});
