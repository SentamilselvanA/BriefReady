import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ApiError,
  requestAnalysis,
  requestAnalysisStream,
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
    // Environment-independent: with no VITE_API_BASE_URL the URL is
    // '/api/analyze'; with a local frontend .env it is prefixed by the
    // backend origin. Either way it must end with the analyze path.
    const calledUrl = global.fetch.mock.calls[0][0];
    expect(String(calledUrl).endsWith('/api/analyze')).toBe(true);
    expect(global.fetch.mock.calls[0][1]).toMatchObject({ method: 'POST' });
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

  it('streams stage events and resolves only with the final result', async () => {
    const finalResult = { originalRequest: 'Build a site.', meta: { engine: 'ai' } };
    const events = [
      `data: ${JSON.stringify({ type: 'stage', stage: 'groq_started' })}\n\n`,
      `data: ${JSON.stringify({ type: 'stage', stage: 'second_pass_completed' })}\n\n`,
      `data: ${JSON.stringify({ type: 'final', result: finalResult })}\n\n`,
    ];
    // Split the stream mid-event to exercise incremental SSE parsing.
    const joined = events.join('');
    const chunks = [joined.slice(0, 20), joined.slice(20, 90), joined.slice(90)];
    const stream = new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    });
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: (name) => (name.toLowerCase() === 'content-type' ? 'text/event-stream' : null) },
      body: stream,
    });

    const stages = [];
    const result = await requestAnalysisStream('Build a site.', {
      onProgress: (stage) => stages.push(stage),
    });

    expect(result).toEqual(finalResult);
    expect(stages).toEqual(['groq_started', 'second_pass_completed']);
    expect(String(global.fetch.mock.calls[0][0]).endsWith('/api/analyze/stream')).toBe(true);
  });

  it('rejects when the stream sends an error event', async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode(
            `data: ${JSON.stringify({ type: 'error', error: { code: 'AI_TIMEOUT', message: 'Timed out.', status: 504 } })}\n\n`
          )
        );
        controller.close();
      },
    });
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'text/event-stream' },
      body: stream,
    });

    await expect(requestAnalysisStream('Build a site.')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'AI_TIMEOUT',
      status: 504,
    });
  });

  it('accepts a plain JSON response from non-streaming servers', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ originalRequest: 'Build a site.', meta: { engine: 'fallback' } }),
    });

    const result = await requestAnalysisStream('Build a site.');
    expect(result.meta.engine).toBe('fallback');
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
