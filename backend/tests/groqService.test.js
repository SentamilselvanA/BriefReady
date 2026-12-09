import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createStructuredCompletion } from '../services/groqService.js';

const baseParams = {
  apiKey: 'test-key',
  model: 'openai/gpt-oss-120b',
  messages: [{ role: 'user', content: 'Extract requirements.' }],
  jsonSchema: { type: 'object' },
  schemaName: 'test_schema',
  timeoutMs: 1000,
};

function completionResponse(content) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content } }] }),
  };
}

describe('Groq structured completion (service seam)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('waits for a delayed Groq response and parses it', async () => {
    global.fetch.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve(completionResponse('{"requirements":[]}')), 40)
        )
    );

    const startedAt = Date.now();
    const data = await createStructuredCompletion(baseParams);
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(35);
    expect(data).toEqual({ requirements: [] });
  });

  it('times out when Groq does not respond in time', async () => {
    global.fetch.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener(
            'abort',
            () => {
              const error = new Error('The operation was aborted');
              error.name = 'AbortError';
              reject(error);
            },
            { once: true }
          );
        })
    );

    await expect(
      createStructuredCompletion({ ...baseParams, timeoutMs: 20 })
    ).rejects.toMatchObject({ code: 'AI_TIMEOUT' });
  });

  it('maps a provider auth error without leaking provider detail', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: 'invalid api key abc123' } }),
    });

    await expect(createStructuredCompletion(baseParams)).rejects.toMatchObject({
      code: 'AI_AUTH_ERROR',
    });
    try {
      await createStructuredCompletion(baseParams);
    } catch (error) {
      expect(error.message).not.toContain('abc123');
    }
  });

  it('rejects invalid JSON returned in the completion content', async () => {
    global.fetch.mockResolvedValue(completionResponse('this is not json {'));
    await expect(createStructuredCompletion(baseParams)).rejects.toMatchObject({
      code: 'AI_MALFORMED_RESPONSE',
    });
  });

  it('rejects an empty completion', async () => {
    global.fetch.mockResolvedValue(completionResponse('   '));
    await expect(createStructuredCompletion(baseParams)).rejects.toMatchObject({
      code: 'AI_MALFORMED_RESPONSE',
    });
  });

  it('maps network failures to provider unavailable', async () => {
    global.fetch.mockRejectedValue(new TypeError('fetch failed'));
    await expect(createStructuredCompletion(baseParams)).rejects.toMatchObject({
      code: 'AI_PROVIDER_UNAVAILABLE',
    });
  });
});
