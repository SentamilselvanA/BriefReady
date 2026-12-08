import { MAX_REQUEST_LENGTH } from '../../src/utils/textUtils.js';
import { AppError, ERROR_CODES } from '../utils/errorMapper.js';

/**
 * Validates the /api/analyze request body without altering the request text.
 * @param {unknown} body
 * @returns {{ text: string }}
 */
export function validateAnalyzeBody(body) {
  if (!body || typeof body !== 'object') {
    throw new AppError(ERROR_CODES.VALIDATION, 400, 'Body must be an object.');
  }
  const { text } = body;
  if (typeof text !== 'string' || text.trim().length === 0) {
    throw new AppError(ERROR_CODES.VALIDATION, 400, 'text must be a non-empty string.');
  }
  if (text.length > MAX_REQUEST_LENGTH) {
    throw new AppError(
      ERROR_CODES.VALIDATION,
      400,
      `text exceeds ${MAX_REQUEST_LENGTH} characters.`
    );
  }
  return { text };
}

/**
 * Validates the /api/analyze/reply request body.
 * @param {unknown} body
 * @returns {{ replyText: string, requirements: Array<object> }}
 */
export function validateReplyBody(body) {
  if (!body || typeof body !== 'object') {
    throw new AppError(ERROR_CODES.VALIDATION, 400, 'Body must be an object.');
  }
  const { replyText, requirements } = body;
  if (typeof replyText !== 'string' || replyText.trim().length === 0) {
    throw new AppError(ERROR_CODES.VALIDATION, 400, 'replyText must be a non-empty string.');
  }
  if (replyText.length > MAX_REQUEST_LENGTH) {
    throw new AppError(
      ERROR_CODES.VALIDATION,
      400,
      `replyText exceeds ${MAX_REQUEST_LENGTH} characters.`
    );
  }
  if (!Array.isArray(requirements)) {
    throw new AppError(ERROR_CODES.VALIDATION, 400, 'requirements must be an array.');
  }
  if (requirements.length > 200) {
    throw new AppError(ERROR_CODES.VALIDATION, 400, 'Too many requirements supplied.');
  }

  const sanitized = requirements.map((item) => {
    const asString = (value, max = 600) => (value == null ? null : String(value).slice(0, max));
    const asNumber = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
    return {
      ...item,
      id: String(item?.id || '').slice(0, 120),
      type: String(item?.type || '').slice(0, 80),
      subType: asString(item?.subType, 80),
      value: String(item?.value || '').slice(0, 240),
      status: String(item?.status || 'UNCLEAR').toUpperCase().slice(0, 20),
      decisionKey: item?.decisionKey ? String(item.decisionKey).slice(0, 80) : undefined,
      vagueTermId: item?.vagueTermId ? String(item.vagueTermId).slice(0, 80) : undefined,
      category: asString(item?.category, 80),
      responsibilityType: asString(item?.responsibilityType, 40),
      quote: asString(item?.quote, 600),
      start: asNumber(item?.start),
      end: asNumber(item?.end),
      priority: item?.priority ? String(item.priority).slice(0, 40) : 'SCOPE-CHANGING',
      origin: asString(item?.origin, 40),
      verified: Boolean(item?.verified),
      needsReview: Boolean(item?.needsReview),
      explanation: asString(item?.explanation, 700),
      clarificationNeeded: asString(item?.clarificationNeeded, 500),
      question: asString(item?.question, 500),
    };
  });

  return { replyText, requirements: sanitized };
}

export { MAX_REQUEST_LENGTH };
