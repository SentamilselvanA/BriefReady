const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

const DEFAULT_ANALYZE_TIMEOUT_MS = 40000;
const DEFAULT_REPLY_TIMEOUT_MS = 35000;

export class ApiError extends Error {
  constructor(code, message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

function endpoint(path) {
  return `${API_BASE}${path}`;
}

async function postJson(path, body, { timeoutMs, signal } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs || DEFAULT_ANALYZE_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  let response;
  try {
    response = await fetch(endpoint(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ApiError(
        timedOut ? 'CLIENT_TIMEOUT' : 'CLIENT_ABORTED',
        timedOut
          ? 'The analysis service took too long to respond.'
          : 'The request was cancelled.'
      );
    }
    throw new ApiError(
      'NETWORK_ERROR',
      'Could not reach the analysis service. Rule-based analysis is still available.'
    );
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const code = payload?.error?.code || `HTTP_${response.status}`;
    const message =
      payload?.error?.message ||
      'The analysis service returned an error. Rule-based analysis is still available.';
    throw new ApiError(code, message, response.status);
  }

  if (!payload || typeof payload !== 'object') {
    throw new ApiError('INVALID_RESPONSE', 'The analysis service returned an invalid response.');
  }

  return payload;
}

const DEFAULT_STREAM_TIMEOUT_MS = 60000;

function fetchErrorToApiError(error, { timedOut, clientAborted }) {
  if (error?.name === 'AbortError') {
    return timedOut
      ? new ApiError('CLIENT_TIMEOUT', 'The analysis service took too long to respond.')
      : new ApiError(
          'CLIENT_ABORTED',
          clientAborted ? 'The request was cancelled.' : 'The analysis request was aborted.'
        );
  }
  return new ApiError(
    'NETWORK_ERROR',
    'Could not reach the analysis service. Rule-based analysis is still available.'
  );
}

function parseSseData(data) {
  const lines = String(data)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim());
  if (lines.length === 0) return null;
  const payload = lines.join('\n');
  if (!payload || payload === '[DONE]') return null;
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

/**
 * Requests AI-first analysis over Server-Sent Events. Stage events are
 * reported via onProgress(stage, event) as the backend pipeline advances
 * (Groq request, response, parsing, Truth Guard, second pass, brief), and
 * the promise resolves only with the final completed analysis — never with
 * partial results. Falls back to a plain JSON response if the server does
 * not stream.
 *
 * @param {string} text
 * @param {{ signal?: AbortSignal, timeoutMs?: number, onProgress?: (stage: string, event: object) => void }} [options]
 * @returns {Promise<object>} the final completed analysis
 */
export async function requestAnalysisStream(text, options = {}) {
  const { timeoutMs = DEFAULT_STREAM_TIMEOUT_MS, signal, onProgress } = options;
  const controller = new AbortController();
  let timedOut = false;
  let clientAborted = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    clientAborted = true;
    controller.abort();
  };
  if (signal) {
    if (signal.aborted) {
      clientAborted = true;
      controller.abort();
    } else {
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  let response;
  try {
    response = await fetch(endpoint('/api/analyze/stream'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
    throw fetchErrorToApiError(error, { timedOut, clientAborted });
  }

  try {
    if (!response.ok) {
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      const code = payload?.error?.code || `HTTP_${response.status}`;
      const message =
        payload?.error?.message ||
        'The analysis service returned an error. Rule-based analysis is still available.';
      throw new ApiError(code, message, response.status);
    }

    const contentType = response.headers?.get?.('content-type') || '';

    // Backwards-compatible servers that answer with plain JSON.
    if (contentType.includes('application/json')) {
      const payload = await response.json();
      if (!payload || typeof payload !== 'object') {
        throw new ApiError('INVALID_RESPONSE', 'The analysis service returned an invalid response.');
      }
      return payload;
    }

    let finalResult = null;
    const handleEvent = (event) => {
      if (!event || typeof event !== 'object') return;
      if (event.type === 'stage') {
        onProgress?.(event.stage, event);
      } else if (event.type === 'final') {
        finalResult = event.result;
      } else if (event.type === 'error') {
        throw new ApiError(
          event.error?.code || 'INTERNAL_ERROR',
          event.error?.message || 'The analysis service failed.',
          event.error?.status || 500
        );
      }
    };

    const consumeText = (rawText) => {
      let buffer = String(rawText || '').replace(/\r\n/g, '\n');
      let index;
      while ((index = buffer.indexOf('\n\n')) >= 0) {
        const chunk = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        const event = parseSseData(chunk);
        if (event) handleEvent(event);
      }
      return buffer;
    };

    if (response.body?.getReader) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer = consumeText(buffer + decoder.decode(value, { stream: true }));
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        const event = parseSseData(buffer);
        if (event) handleEvent(event);
      }
    } else {
      consumeText(await response.text());
    }

    if (!finalResult || typeof finalResult !== 'object') {
      throw new ApiError('INVALID_RESPONSE', 'The analysis service returned an invalid response.');
    }
    return finalResult;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw fetchErrorToApiError(error, { timedOut, clientAborted });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Requests hybrid AI analysis from the secure backend.
 * @param {string} text
 * @param {{ signal?: AbortSignal, timeoutMs?: number }} [options]
 * @returns {Promise<object>}
 */
export function requestAnalysis(text, options = {}) {
  return postJson('/api/analyze', { text }, options);
}

/**
 * Requests semantic reply analysis from the backend.
 * @param {string} replyText
 * @param {Array<object>} requirements
 * @param {{ signal?: AbortSignal, timeoutMs?: number }} [options]
 * @returns {Promise<object>}
 */
export function requestReplyAnalysis(replyText, requirements, options = {}) {
  return postJson(
    '/api/analyze/reply',
    { replyText, requirements },
    { timeoutMs: DEFAULT_REPLY_TIMEOUT_MS, ...options }
  );
}

/**
 * Checks backend health. Returns null when unreachable.
 * @returns {Promise<object | null>}
 */
export async function checkHealth() {
  try {
    const response = await fetch(endpoint('/api/health'), {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}
