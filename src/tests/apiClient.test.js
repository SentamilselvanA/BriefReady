import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ApiError,
  requestAnalysis,
  requestReplyAnalysis,
} from '../services/apiClient.js';

describe('apiClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the parsed analysis payload', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ originalRequest: 'Build a site.', meta: { engine: 'ai' } }),
    });

    const result = await requestAnalysis('Build a site.');
    expect(result.meta.engine).toBe('ai');
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/analyze',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('throws a typed ApiError for provider error responses', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({
        error: { code: 'AI_RATE_LIMITED', message: 'Rate limit reached.' },
      }),
    });

    await expect(requestAnalysis('Build a site.')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'AI_RATE_LIMITED',
      status: 429,
    });
  });

  it('throws NETWORK_ERROR when the backend is unreachable', async () => {
    global.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(requestAnalysis('Build a site.')).rejects.toBeInstanceOf(ApiError);
    await expect(requestAnalysis('Build a site.')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('sends unresolved requirements to the reply endpoint', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ updatedRequirements: [], updates: [], ambiguousNotes: [] }),
    });

    await requestReplyAnalysis('Budget is $3,000.', [{ id: 'm1', status: 'MISSING' }]);

    const [, options] = global.fetch.mock.calls[0];
    const body = JSON.parse(options.body);
    expect(body.replyText).toBe('Budget is $3,000.');
    expect(body.requirements[0].id).toBe('m1');
  });
});
