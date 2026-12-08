import { appError, ERROR_CODES } from '../utils/errorMapper.js';
import { makeGroqHttpError } from './groqErrors.js';

/** Single source of truth for automatic Groq model selection. */
export const GROQ_MODELS_ENDPOINT = 'https://api.groq.com/openai/v1/models';
export const GROQ_MODEL_AUTO = 'auto';

/**
 * Preferred production models, in BriefReady's priority order. The first entry
 * is only a preference; it is used only after the live Models API confirms it.
 */
export const PREFERRED_GROQ_MODELS = Object.freeze([
  'openai/gpt-oss-120b',
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-20b',
  'llama-3.1-8b-instant',
]);

export const DEFAULT_GROQ_MODEL = GROQ_MODEL_AUTO;

function modelId(model) {
  if (typeof model === 'string') return model;
  if (!model || typeof model !== 'object') return '';
  return String(model.id || model.name || model.model || '').trim();
}

function modelIsEligible(model) {
  if (typeof model === 'string') return Boolean(model.trim());
  if (!model || typeof model !== 'object') return false;

  if (model.active === false) return false;
  if (model.available === false) return false;
  if (model.enabled === false) return false;
  if (model.disabled === true) return false;
  if (model.deprecated === true) return false;
  if (model.archived === true) return false;
  if (model.deleted === true) return false;
  if (model.internal === true) return false;

  const status = String(model.status || model.lifecycle || model.release_stage || '').toLowerCase();
  if (/deprecated|decommissioned|disabled|inactive|unavailable|archived|deleted|sunset|shutdown/.test(status)) {
    return false;
  }

  return Boolean(modelId(model));
}

function modelIsProduction(model) {
  if (typeof model === 'string') return !/preview|experimental|nightly|canary|alpha|beta/i.test(model);
  if (!model || typeof model !== 'object') return false;
  if (model.preview === true || model.is_preview === true) return false;
  const id = modelId(model).toLowerCase();
  if (/preview|experimental|nightly|canary|alpha|beta/.test(id)) return false;
  if (model.production === true || model.is_production === true) return true;
  const stage = String(model.status || model.lifecycle || model.release_stage || model.tier || '').toLowerCase();
  if (/preview|experimental|evaluation|testing|beta|alpha|nightly|canary/.test(stage)) return false;
  return true;
}

function normalizeModelName(value) {
  return String(value || '').trim();
}

function isAutoModel(value) {
  const normalized = normalizeModelName(value).toLowerCase();
  return !normalized || normalized === GROQ_MODEL_AUTO || normalized === 'automatic' || normalized === 'auto-detect';
}

/**
 * Builds a bounded, de-duplicated ordered model attempt chain. Only model IDs
 * actually present in the authenticated Models API response are eligible.
 *
 * @param {Array<string | object>} availableModels
 * @param {object} [options]
 * @param {string} [options.primaryModel]
 * @param {string} [options.fallbackModel]
 * @param {string[]} [options.preferredModels]
 * @param {number} [options.maxAttempts]
 * @returns {string[]}
 */
export function buildGroqModelChain(
  availableModels = [],
  {
    primaryModel = GROQ_MODEL_AUTO,
    fallbackModel = GROQ_MODEL_AUTO,
    preferredModels = PREFERRED_GROQ_MODELS,
    maxAttempts,
  } = {}
) {
  const eligible = (Array.isArray(availableModels) ? availableModels : []).filter(modelIsEligible);
  const eligibleIds = new Set(eligible.map(modelId).filter(Boolean));
  const productionIds = new Set(eligible.filter(modelIsProduction).map(modelId).filter(Boolean));
  const ordered = [];
  const limit = Math.max(1, Math.min(32, maxAttempts || preferredModels.length + 2));

  const add = (id, requireProduction = false) => {
    const candidate = normalizeModelName(id);
    if (!candidate || ordered.includes(candidate)) return;
    if (!eligibleIds.has(candidate)) return;
    if (requireProduction && !productionIds.has(candidate)) return;
    ordered.push(candidate);
  };

  const explicitPrimary = isAutoModel(primaryModel) ? '' : normalizeModelName(primaryModel);
  const explicitFallback = isAutoModel(fallbackModel) ? '' : normalizeModelName(fallbackModel);

  if (explicitPrimary) add(explicitPrimary, true);
  if (explicitFallback) add(explicitFallback, true);

  // Preferred production models. Fall through in order; never invent access.
  for (const preferred of preferredModels) {
    if (productionIds.has(preferred)) add(preferred, true);
  }

  // If no preferred production model is available, use other production model
  // IDs only as a last resort. Never choose preview, deprecated, or unavailable.
  if (ordered.length === 0) {
    const productionSorted = eligible
      .filter((model) => modelIsProduction(model))
      .map(modelId)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
    for (const id of productionSorted) {
      add(id, true);
      if (ordered.length >= limit) break;
    }
  }

  return ordered.slice(0, limit);
}

/**
 * Selects the highest-priority available model.
 * @param {Array<string | object>} availableModels
 * @param {object} [options]
 * @returns {string | null}
 */
export function selectBestGroqModel(availableModels = [], options = {}) {
  return buildGroqModelChain(availableModels, { ...options, maxAttempts: 1 })[0] || null;
}

/**
 * Authenticated GET /models. Returns normalized model records in memory only.
 * @param {object} params
 * @param {string} params.apiKey
 * @param {number} [params.timeoutMs]
 * @param {AbortSignal} [params.signal]
 * @returns {Promise<Array<object>>}
 */
export async function fetchAvailableGroqModels({ apiKey, timeoutMs = 10000, signal } = {}) {
  if (!apiKey) throw appError(ERROR_CODES.AUTH, 'GROQ_API_KEY is not configured.');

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
    response = await fetch(GROQ_MODELS_ENDPOINT, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      const timeoutError = appError(
        timedOut ? ERROR_CODES.TIMEOUT : ERROR_CODES.PROVIDER,
        timedOut ? 'Groq model discovery timed out.' : 'Groq model discovery aborted.'
      );
      timeoutError.failureKind = timedOut ? 'timeout' : 'aborted';
      throw timeoutError;
    }
    const networkError = appError(ERROR_CODES.PROVIDER, 'Groq model discovery network failure.');
    networkError.failureKind = 'network';
    throw networkError;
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
    throw makeGroqHttpError(response.status, payload, 'Groq Models API error');
  }

  const rawModels = Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload)
      ? payload
      : [];

  return rawModels
    .filter((model) => Boolean(modelId(model)))
    .map((model) => ({ ...model, id: modelId(model) }));
}

/**
 * Fetches and ranks models for one call.
 * @param {object} params
 * @returns {Promise<{ availableModels: Array<object>, eligibleModels: string[], selectedModel: string | null, fallbackModels: string[], preferredModels: string[], selectionReason: string }>}
 */
export async function discoverGroqModels(params = {}) {
  const availableModels = await fetchAvailableGroqModels(params);
  const eligibleModels = buildGroqModelChain(availableModels, {
    primaryModel: params.primaryModel || GROQ_MODEL_AUTO,
    fallbackModel: params.fallbackModel || GROQ_MODEL_AUTO,
    maxAttempts: 32,
  });
  const selectedModel = eligibleModels[0] || null;

  let selectionReason = 'No preferred or other eligible production model was returned for this API key.';
  if (selectedModel) {
    const preferredIndex = PREFERRED_GROQ_MODELS.indexOf(selectedModel);
    if (preferredIndex === 0) selectionReason = 'Highest-priority preferred production model is accessible.';
    else if (preferredIndex > 0) selectionReason = `Higher-priority preferred models are unavailable; selected preferred production model at priority ${preferredIndex + 1}.`;
    else selectionReason = 'No preferred model was accessible; selected another eligible production model.';
  }

  return {
    availableModels,
    eligibleModels,
    selectedModel,
    fallbackModels: eligibleModels.slice(1),
    preferredModels: [...PREFERRED_GROQ_MODELS],
    selectionReason,
  };
}
