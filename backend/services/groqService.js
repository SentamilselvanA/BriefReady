import { appError, ERROR_CODES } from '../utils/errorMapper.js';
import { makeGroqHttpError } from './groqErrors.js';
import {
  buildGroqModelChain,
  fetchAvailableGroqModels,
  GROQ_MODEL_AUTO,
} from './groqModels.js';

export const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

/**
 * A single Groq structured-output call with timeout support.
 *
 * @param {object} params
 * @param {string} params.apiKey
 * @param {string} params.model
 * @param {Array<{role: string, content: string}>} params.messages
 * @param {object} params.jsonSchema
 * @param {string} params.schemaName
 * @param {number} [params.timeoutMs]
 * @param {AbortSignal} [params.signal]
 * @returns {Promise<object>} Parsed JSON object
 */
export async function createStructuredCompletion({
  apiKey,
  model,
  messages,
  jsonSchema,
  schemaName,
  timeoutMs = 25000,
  signal,
}) {
  if (!apiKey) {
    throw appError(ERROR_CODES.AUTH, 'GROQ_API_KEY is not configured.');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  let response;
  try {
    response = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.1,
        max_completion_tokens: 6000,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: schemaName,
            strict: true,
            schema: jsonSchema,
          },
        },
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      if (timedOut) {
        const timeoutError = appError(ERROR_CODES.TIMEOUT, 'Groq request timed out.');
        timeoutError.failureKind = 'timeout';
        timeoutError.retryWithNextModel = true;
        throw timeoutError;
      }
      const abortedError = appError(ERROR_CODES.PROVIDER, 'Groq request aborted.');
      abortedError.failureKind = 'aborted';
      abortedError.retryWithNextModel = false;
      throw abortedError;
    }
    const networkError = appError(
      ERROR_CODES.PROVIDER,
      `Groq network failure: ${error?.message || 'unknown'}`
    );
    networkError.failureKind = 'network';
    networkError.retryWithNextModel = !signal?.aborted;
    throw networkError;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }

  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    throw makeGroqHttpError(response.status, payload, `Groq provider error (${response.status})`);
  }

  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    const malformed = appError(ERROR_CODES.MALFORMED, 'Groq response was not valid JSON.');
    malformed.failureKind = 'model_incompatible';
    malformed.retryWithNextModel = true;
    throw malformed;
  }

  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    const emptyError = appError(ERROR_CODES.MALFORMED, 'Groq returned an empty completion.');
    emptyError.failureKind = 'model_incompatible';
    emptyError.retryWithNextModel = true;
    throw emptyError;
  }

  try {
    return JSON.parse(content);
  } catch (error) {
    const parseError = appError(ERROR_CODES.MALFORMED, 'Groq completion was not parseable JSON.');
    parseError.failureKind = 'model_incompatible';
    parseError.retryWithNextModel = true;
    throw parseError;
  }
}

/**
 * Tries only verified, eligible models from the authenticated Groq Models API.
 * Ordered attempts are bounded. Automatic selection prefers production models in
 * `PREFERRED_GROQ_MODELS`, then other eligible production models.
 *
 * Model-unavailable / model-incompatible / malformed-model output / transient
 * provider / timeout failures advance to the next model. Authentication,
 * insufficient quota, billing, rate-limit, and aborted requests stop without
 * silently switching models.
 */
export async function structuredCompletionWithFallback({
  apiKey,
  primaryModel = GROQ_MODEL_AUTO,
  fallbackModel = GROQ_MODEL_AUTO,
  messages,
  jsonSchema,
  schemaName,
  timeoutMs,
  signal,
  availableModels,
  validateResponse,
}) {
  if (!apiKey) throw appError(ERROR_CODES.AUTH, 'GROQ_API_KEY is not configured.');

  const discoveredModels = availableModels || (await fetchAvailableGroqModels({ apiKey, timeoutMs, signal }));
  const models = buildGroqModelChain(discoveredModels, {
    primaryModel: primaryModel || GROQ_MODEL_AUTO,
    fallbackModel: fallbackModel || GROQ_MODEL_AUTO,
  });

  if (models.length === 0) {
    const noModelError = appError(
      ERROR_CODES.MODEL_UNAVAILABLE,
      'No preferred or eligible production Groq model was returned for this API key.'
    );
    noModelError.failureKind = 'model_unavailable';
    noModelError.retryWithNextModel = false;
    noModelError.attempts = [];
    throw noModelError;
  }

  const attempts = [];
  const retryOnNextCodes = [
    ERROR_CODES.PROVIDER,
    ERROR_CODES.TIMEOUT,
    ERROR_CODES.MALFORMED,
    ERROR_CODES.MODEL_UNAVAILABLE,
    ERROR_CODES.MODEL_INCOMPATIBLE,
  ];

  for (let i = 0; i < models.length; i += 1) {
    const model = models[i];
    try {
      const data = await createStructuredCompletion({
        apiKey,
        model,
        messages,
        jsonSchema,
        schemaName,
        timeoutMs,
        signal,
      });

      if (validateResponse) {
        let validation;
        try {
          validation = validateResponse(data);
        } catch {
          validation = false;
        }
        const success = validation?.success ?? validation;
        if (!success) {
          const schemaError = appError(
            ERROR_CODES.SCHEMA,
            `Groq output failed schema validation for model ${model}.`
          );
          schemaError.failureKind = 'model_incompatible';
          schemaError.retryWithNextModel = true;
          throw schemaError;
        }
      }

      return { data, model, attempts, modelsConsidered: models };
    } catch (error) {
      attempts.push({
        model,
        code: error?.code || ERROR_CODES.INTERNAL,
        failureKind: error?.failureKind || null,
      });
      error.attempts = attempts;

      const code = error?.code || ERROR_CODES.INTERNAL;
      const isLast = i === models.length - 1;
      if (isLast) throw error;

      const retryable =
        error?.retryWithNextModel === true ||
        (error?.retryWithNextModel !== false && retryOnNextCodes.includes(code)) ||
        (error?.retryWithNextModel !== false && code === ERROR_CODES.SCHEMA && error?.failureKind === 'model_incompatible');

      if (!retryable) throw error;
    }
  }

  throw appError(ERROR_CODES.PROVIDER, 'No Groq models were available.');
}
