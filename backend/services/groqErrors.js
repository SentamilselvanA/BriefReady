import { appError, ERROR_CODES } from '../utils/errorMapper.js';

const MODEL_UNAVAILABLE_PATTERN =
  /\b(?:model[_-]?(?:not[_-]?found|unavailable|inactive|disabled|deprecated|decommissioned)|no\s+such\s+model|invalid[_-]?model|model[_-]?name[_-]?invalid)\b|model\s+.*(?:does\s+not\s+exist|not\s+found|unavailable|inactive|disabled|deprecated|decommissioned|not\s+available)|model\s+.*(?:you\s+do\s+not\s+have\s+access|not\s+permitted)|(?:unknown|unrecognized)\s+model/i;

const MODEL_INCOMPATIBLE_PATTERN =
  /model\s+.*(?:not\s+support|doesn't\s+support|does\s+not\s+support|unsupported|incompatible)|model\s+.*not\s+.*support|unsupported\s+model|model\s+incompatible|(?:json[_-]?schema|structured[_-]?outputs?|response[_-]?format|schema).*(?:not\s+support|unsupported)|(?:not\s+support|unsupported).*(?:json[_-]?schema|structured[_-]?outputs?|response[_-]?format|schema)/i;

const INSUFFICIENT_QUOTA_PATTERN =
  /insufficient[_\s-]?(?:quota|credit|credits|funds|balance)|quota.*(?:exceeded|exhausted|depleted)|(?:credit|credits).*(?:exhausted|insufficient|depleted)|out\s+of\s+credits|spend(?:ing)?\s+limit|payment\s+required|insufficient[_\s-]?balance|account.*(?:suspended|deactivated).*(?:billing|payment)/i;

const BILLING_PATTERN =
  /billing|payment\s+(?:failed|required|overdue)|past\s+due|unpaid\s+invoice|payment\s+method|credit\s+card\s+required|account\s+(?:suspended|deactivated)|spend(?:ing)?\s+limit|payment\s+limit/i;

const RATE_LIMIT_PATTERN =
  /rate[_\s-]?limit|too\s+many\s+requests|requests?\s+per\s+(?:minute|hour|day)|tokens?\s+per\s+(?:minute|hour|day)|tpm|tpd|rpm/i;

/**
 * @param {unknown} payload
 * @returns {{ code: string, type: string, message: string }}
 */
export function readProviderError(payload) {
  const outer = payload && typeof payload === 'object' ? payload : {};
  const nested = outer.error && typeof outer.error === 'object' ? outer.error : outer;
  return {
    code: String(nested.code || nested.error_code || outer.code || '').slice(0, 120),
    type: String(nested.type || nested.error_type || outer.type || '').slice(0, 120),
    message: String(nested.message || outer.message || '').slice(0, 500),
  };
}

function providerDetail(status, providerError, fallbackMessage) {
  const kind = [providerError.code, providerError.type, providerError.message].join(' ');
  return `${fallbackMessage} (${status}); providerCode=${providerError.code || 'none'}; type=${
    providerError.type || 'none'
  }; kind=${kind ? 'present' : 'none'}`;
}

/**
 * Converts a failed Groq HTTP response into a sanitized application error.
 * Provider response bodies are inspected in memory only; they are never logged
 * or returned to the browser. Raw provider messages are not attached as logs.
 *
 * @param {number} status
 * @param {unknown} payload
 * @param {string} [fallbackMessage]
 * @returns {Error}
 */
export function makeGroqHttpError(status, payload, fallbackMessage = 'Groq provider error') {
  const providerError = readProviderError(payload);
  const haystack = [providerError.code, providerError.type, providerError.message].join(' ').toLowerCase();
  let error;

  if (status === 401 || status === 403) {
    error = appError(ERROR_CODES.AUTH, providerDetail(status, providerError, 'Groq auth failure'));
    error.failureKind = 'auth';
    error.retryWithNextModel = false;
    return error;
  }

  if (status === 402) {
    error = appError(ERROR_CODES.BILLING, providerDetail(status, providerError, 'Groq billing error'));
    error.failureKind = 'billing';
    error.retryWithNextModel = false;
    return error;
  }

  if (status === 429) {
    const insufficientQuota = INSUFFICIENT_QUOTA_PATTERN.test(haystack);
    const billing = BILLING_PATTERN.test(haystack);
    if (insufficientQuota || billing) {
      const code = insufficientQuota ? ERROR_CODES.QUOTA : ERROR_CODES.BILLING;
      error = appError(code, providerDetail(status, providerError, 'Groq quota/billing error'));
      error.failureKind = insufficientQuota ? 'insufficient_quota' : 'billing';
      error.retryWithNextModel = false;
      return error;
    }

    error = appError(ERROR_CODES.RATE_LIMIT, providerDetail(status, providerError, 'Groq rate limit'));
    error.failureKind = 'rate_limit';
    error.retryWithNextModel = false;
    if (RATE_LIMIT_PATTERN.test(haystack)) error.detail = `${error.detail}; recognized=rate_limit`;
    return error;
  }

  const modelUnavailable =
    (status === 400 || status === 404 || status === 422 || status === 503) &&
    MODEL_UNAVAILABLE_PATTERN.test(haystack);
  if (modelUnavailable) {
    error = appError(ERROR_CODES.MODEL_UNAVAILABLE, providerDetail(status, providerError, 'Groq model unavailable'));
    error.failureKind = 'model_unavailable';
    error.retryWithNextModel = true;
    return error;
  }

  const modelIncompatible =
    (status === 400 || status === 404 || status === 422 || status === 500) &&
    MODEL_INCOMPATIBLE_PATTERN.test(haystack);
  if (modelIncompatible) {
    error = appError(ERROR_CODES.MODEL_INCOMPATIBLE, providerDetail(status, providerError, 'Groq model incompatible'));
    error.failureKind = 'model_incompatible';
    error.retryWithNextModel = true;
    return error;
  }

  error = appError(ERROR_CODES.PROVIDER, providerDetail(status, providerError, fallbackMessage));
  error.failureKind = status >= 500 ? 'provider_transient' : 'provider_error';
  error.retryWithNextModel = status >= 500;
  return error;
}
