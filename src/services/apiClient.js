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
