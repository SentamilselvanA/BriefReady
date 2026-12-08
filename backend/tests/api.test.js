import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

const baseConfig = {
  groqApiKey: '',
  primaryModel: 'openai/gpt-oss-120b',
  fallbackModel: 'openai/gpt-oss-20b',
  allowedOrigins: ['http://localhost:5173'],
  rateLimitWindowMs: 60_000,
  rateLimitMax: 100,
  groqTimeoutMs: 5000,
};

describe('BriefReady backend API', () => {
  it('reports health without exposing secrets', async () => {
    const app = createApp(baseConfig);
    const res = await request(app).get('/api/health').expect(200);

    expect(res.body.status).toBe('ok');
    expect(res.body.aiConfigured).toBe(false);
    expect(res.body.verificationMode).toBe('deterministic-second-pass');
    expect(JSON.stringify(res.body)).not.toMatch(/gsk_|api[_-]?key/i);
  });

  it('rejects empty analysis input', async () => {
    const app = createApp(baseConfig);
    const res = await request(app).post('/api/analyze').send({ text: '   ' }).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects oversized analysis input', async () => {
    const app = createApp(baseConfig);
    const res = await request(app)
      .post('/api/analyze')
      .send({ text: 'a'.repeat(8001) })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns an honest fallback analysis when AI is not configured', async () => {
    const app = createApp(baseConfig);
    const text = 'Build a modern website quickly.';
    const res = await request(app).post('/api/analyze').send({ text }).expect(200);

    expect(res.body.originalRequest).toBe(text);
    expect(res.body.meta.engine).toBe('fallback');
    expect(res.body.meta.fallbackReason).toBe('AI_NOT_CONFIGURED');
    expect(res.body.meta.aiSucceeded).toBe(false);
    expect(res.body.meta.verification.mode).toBe('deterministic');
    expect(Array.isArray(res.body.requirements)).toBe(true);

    for (const item of res.body.requirements.filter((r) => r.status === 'CONFIRMED')) {
      expect(item.verified).toBe(true);
      expect(text.slice(item.start, item.end)).toBe(item.quote);
    }
  });

  it('returns fallback reply processing when AI is not configured', async () => {
    const app = createApp(baseConfig);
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

    const res = await request(app)
      .post('/api/analyze/reply')
      .send({ replyText: 'Budget is $3,000.', requirements })
      .expect(200);

    expect(res.body.meta.engine).toBe('fallback');
    expect(res.body.meta.fallbackReason).toBe('AI_NOT_CONFIGURED');
    expect(res.body.updatedRequirements).toHaveLength(1);
    expect(res.body.updatedRequirements[0].status).toBe('CONFIRMED');
    expect(res.body.updatedRequirements[0].replyQuote).toContain('$3,000');
  });

  it('rate-limits repeated analysis requests', async () => {
    const app = createApp({ ...baseConfig, rateLimitMax: 1 });
    await request(app).post('/api/analyze').send({ text: 'Build a website.' }).expect(200);
    const res = await request(app).post('/api/analyze').send({ text: 'Build a website.' }).expect(429);
    expect(res.body.error.code).toBe('AI_RATE_LIMITED');
  });
});
