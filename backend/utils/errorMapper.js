/**
 * Maps low-level provider and validation failures to safe client-facing error
 * codes. Messages never contain API keys, headers, or raw provider payloads.
 */

export const ERROR_CODES = {
  VALIDATION: 'VALIDATION_ERROR',
  AUTH: 'AI_AUTH_ERROR',
  RATE_LIMIT: 'AI_RATE_LIMITED',
  TIMEOUT: 'AI_TIMEOUT',
  PROVIDER: 'AI_PROVIDER_UNAVAILABLE',
  MODEL_UNAVAILABLE: 'AI_MODEL_UNAVAILABLE',
  MODEL_INCOMPATIBLE: 'AI_MODEL_INCOMPATIBLE',
  BILLING: 'AI_BILLING_ERROR',
  QUOTA: 'AI_INSUFFICIENT_QUOTA',
  MALFORMED: 'AI_MALFORMED_RESPONSE',
  SCHEMA: 'AI_SCHEMA_MISMATCH',
  INTERNAL: 'INTERNAL_ERROR',
};

const SAFE_MESSAGES = {
  [ERROR_CODES.VALIDATION]: 'The request could not be validated. Please check the input and try again.',
  [ERROR_CODES.AUTH]: 'The AI provider rejected the server credentials. Rule-based analysis can still be used.',
  [ERROR_CODES.RATE_LIMIT]: 'The AI provider rate limit was reached. Please retry shortly.',
  [ERROR_CODES.TIMEOUT]: 'The AI provider took too long to respond. Rule-based analysis can still be used.',
  [ERROR_CODES.PROVIDER]: 'The AI provider is currently unavailable. Rule-based analysis can still be used.',
  [ERROR_CODES.MODEL_UNAVAILABLE]: 'The selected AI model is unavailable. Rule-based analysis can still be used.',
  [ERROR_CODES.MODEL_INCOMPATIBLE]: 'The selected AI model is not compatible with this request. Rule-based analysis can still be used.',
  [ERROR_CODES.BILLING]: 'The AI provider reports a billing problem. Rule-based analysis can still be used.',
  [ERROR_CODES.QUOTA]: 'The AI provider quota is insufficient. Rule-based analysis can still be used.',
  [ERROR_CODES.MALFORMED]: 'The AI provider returned malformed data. Rule-based analysis can still be used.',
  [ERROR_CODES.SCHEMA]: 'The AI provider returned data that did not match the required schema. Rule-based analysis can still be used.',
  [ERROR_CODES.INTERNAL]: 'An unexpected server error occurred.',
};

export class AppError extends Error {
  /**
   * @param {string} code
   * @param {number} [status]
   * @param {string} [detail] Internal-only detail; never sent to clients.
   */
  constructor(code, status = 500, detail = '') {
    const message = SAFE_MESSAGES[code] || SAFE_MESSAGES[ERROR_CODES.INTERNAL];
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

/**
 * @param {string} code
 * @param {string} [detail]
 * @returns {AppError}
 */
export function appError(code, detail = '') {
  const statusByCode = {
    [ERROR_CODES.VALIDATION]: 400,
    [ERROR_CODES.AUTH]: 502,
    [ERROR_CODES.RATE_LIMIT]: 429,
    [ERROR_CODES.TIMEOUT]: 504,
    [ERROR_CODES.PROVIDER]: 502,
    [ERROR_CODES.MODEL_UNAVAILABLE]: 502,
    [ERROR_CODES.MODEL_INCOMPATIBLE]: 502,
    [ERROR_CODES.BILLING]: 402,
    [ERROR_CODES.QUOTA]: 429,
    [ERROR_CODES.MALFORMED]: 502,
    [ERROR_CODES.SCHEMA]: 502,
    [ERROR_CODES.INTERNAL]: 500,
  };
  return new AppError(code, statusByCode[code] || 500, detail);
}

/**
 * Safe error body for clients.
 * @param {AppError | Error} error
 * @returns {{ error: { code: string, message: string } }}
 */
export function toErrorResponse(error) {
  if (error instanceof AppError) {
    return { error: { code: error.code, message: error.message } };
  }
  return { error: { code: ERROR_CODES.INTERNAL, message: SAFE_MESSAGES[ERROR_CODES.INTERNAL] } };
}
