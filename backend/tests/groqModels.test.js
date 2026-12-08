import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  buildGroqModelChain,
  fetchAvailableGroqModels,
  PREFERRED_GROQ_MODELS,
  selectBestGroqModel,
} from '../services/groqModels.js';
import { structuredCompletionWithFallback } from '../services/groqService.js';

const available = PREFERRED_GROQ_MODELS.map((id) => ({ id, active: true }));

describe('automatic Groq model discovery', () => {
  it('chooses preferred production models in required priority order', () => {
    expect(selectBestGroqModel(available)).toBe('openai/gpt-oss-120b');
    expect(selectBestGroqModel(available.filter((m) => m.id !== PREFERRED_GROQ_MODELS[0]))).toBe(
      'llama-3.3-70b-versatile'
    );
    expect(selectBestGroqModel(available.filter((m) => !m.id.startsWith('openai/')))).toBe(
      'llama-3.3-70b-versatile'
    );
    expect(selectBestGroqModel(available.slice(3))).toBe('llama-3.1-8b-instant');
  });

  it('skips unavailable, inactive, deprecated, preview, and invented models', () => {
    const chain = buildGroqModelChain([
      { id: 'openai/gpt-oss-120b', active: false },
      { id: 'llama-3.3-70b-versatile', available: false },
      { id: 'openai/gpt-oss-20b', deprecated: true },
      { id: 'llama-3.1-8b-instant', status: 'preview' },
      { id: 'llama-3.3-70b-versatile-preview', active: true },
    ]);
    expect(chain).not.toContain('openai/gpt-oss-120b');
    expect(chain).not.toContain('llama-3.3-70b-versatile');
    expect(chain).not.toContain('openai/gpt-oss-20b');
    expect(chain).not.toContain('llama-3.1-8b-instant');
    expect(chain).not.toContain('llama-3.3-70b-versatile-preview'); // preview excluded when no preferred production model
    // When a preferred production model is available, it wins.
    expect(
      selectBestGroqModel([
        { id: 'llama-3.1-8b-instant', active: true },
        { id: 'x-preview', active: true },
      ])
    ).toBe('llama-3.1-8b-instant');
  });

  it('rejects invented IDs and respects an available explicit pin', () => {
    expect(selectBestGroqModel(available, { primaryModel: 'invented-model' })).toBe(
      'openai/gpt-oss-120b'
    ); // explicit unavailable pin cannot displace verified preferred
    expect(selectBestGroqModel(available, { primaryModel: 'llama-3.1-8b-instant' })).toBe(
      'llama-3.1-8b-instant'
    );
  });
});

describe('GroqModels API', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it('fetches /models with server-side bearer auth and returns only model records', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [{ id: 'openai/gpt-oss-120b', active: true }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const models = await fetchAvailableGroqModels({ apiKey: 'secret-test-key', timeoutMs: 1000 });
    expect(models[0].id).toBe('openai/gpt-oss-120b');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/models',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer secret-test-key' }),
      })
    );
  });
});

describe('ordered structured-output model fallback', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => vi.restoreAllMocks());

  const params = {
    apiKey: 'secret-test-key',
    messages: [{ role: 'user', content: 'test' }],
    jsonSchema: { type: 'object' },
    schemaName: 'test',
    availableModels: available,
    timeoutMs: 1000,
    primaryModel: 'auto',
    fallbackModel: 'auto',
    validateResponse: () => true,
  };

  it('tries the next eligible model on model_not_found, bounded to available models', async () => {
    const calls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url, options) => {
        const body = JSON.parse(options.body);
        calls.push(body.model);
        if (calls.length === 1) {
          return {
            ok: false,
            status: 400,
            json: async () => ({ error: { code: 'model_not_found', message: 'model does not exist' } }),
          };
        }
        return { ok: true, json: async () => ({ choices: [{ message: { content: '{}' } }] }) };
      })
    );

    const result = await structuredCompletionWithFallback(params);
    expect(calls[0]).toBe('openai/gpt-oss-120b');
    expect(calls[1]).toBe('llama-3.3-70b-versatile');
    expect(result.model).toBe('llama-3.3-70b-versatile');
    expect(result.attempts[0].failureKind).toBe('model_unavailable');
  });

  it('tries next model when output fails strict schema validation', async () => {
    let validationCount = 0;
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        calls += 1;
        return { ok: true, json: async () => ({ choices: [{ message: { content: '{}' } }] }) };
      })
    );

    const result = await structuredCompletionWithFallback({
      ...params,
      validateResponse: () => {
        validationCount += 1;
        return validationCount > 1;
      },
    });

    expect(calls).toBe(2);
    expect(result.model).toBe('llama-3.3-70b-versatile');
  });

  it('tries next model on malformed JSON output', async () => {
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        calls += 1;
        return {
          ok: true,
          json: async () => ({
            choices: [{ message: { content: calls === 1 ? 'not-json' : '{}' } }],
          }),
        };
      })
    );

    const result = await structuredCompletionWithFallback(params);
    expect(calls).toBe(2);
    expect(result.model).toBe('llama-3.3-70b-versatile');
  });

  it('does not switch models on authentication failure', async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(structuredCompletionWithFallback(params)).rejects.toMatchObject({
      code: 'AI_AUTH_ERROR',
      retryWithNextModel: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not switch models on insufficient quota, billing, or rate limits', async () => {
    for (const scenario of [
      { status: 429, body: { error: { code: 'insufficient_quota' } }, code: 'AI_INSUFFICIENT_QUOTA' },
      { status: 402, body: { error: { message: 'billing required' } }, code: 'AI_BILLING_ERROR' },
      { status: 429, body: { error: { code: 'rate_limit' } }, code: 'AI_RATE_LIMITED' },
    ]) {
      const fetchMock = vi.fn(async () => ({
        ok: false,
        status: scenario.status,
        json: async () => scenario.body,
      }));
      vi.stubGlobal('fetch', fetchMock);
      await expect(structuredCompletionWithFallback(params)).rejects.toMatchObject({ code: scenario.code });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });
});
