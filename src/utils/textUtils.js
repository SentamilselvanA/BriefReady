export const MAX_REQUEST_LENGTH = 8000;

/**
 * Validates raw user project request input without modifying its original characters.
 * @param {string} rawText
 * @returns {{ valid: boolean, error: string | null }}
 */
export function validateRequestInput(rawText) {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return {
      valid: false,
      error: 'Please paste or enter a client project request before analysing.',
    };
  }

  if (rawText.length > MAX_REQUEST_LENGTH) {
    return {
      valid: false,
      error: `Request exceeds the ${MAX_REQUEST_LENGTH.toLocaleString()} character safety limit (${rawText.length.toLocaleString()} characters entered). Please shorten the message.`,
    };
  }

  return { valid: true, error: null };
}

/**
 * Collapses repeated whitespace for safe comparison while keeping original text untouched.
 * @param {string} str
 * @returns {string}
 */
export function normalizeWhitespace(str) {
  return String(str ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Generates a unique, readable requirement identifier.
 * @param {string} prefix
 * @returns {string}
 */
let idCounter = 0;
export function createId(prefix = 'req') {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

/**
 * Extracts a short window of surrounding text around a match index for context analysis.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @param {number} radius
 * @returns {string}
 */
export function getSurroundingContext(text, start, end, radius = 40) {
  const safeStart = Math.max(0, start - radius);
  const safeEnd = Math.min(text.length, end + radius);
  return text.slice(safeStart, safeEnd);
}

/**
 * Splits text into non-overlapping highlighted segments for safe React plain-text rendering.
 * Never uses dangerouslySetInnerHTML.
 * @param {string} text
 * @param {Array<{ id: string, start: number, end: number, status: string, value: string }>} items
 * @param {string | null} activeItemId
 */
export function buildHighlightedSegments(text, items, activeItemId = null) {
  if (!text) return [];

  const validItems = items
    .filter(
      (item) =>
        typeof item.start === 'number' &&
        typeof item.end === 'number' &&
        item.start >= 0 &&
        item.end <= text.length &&
        item.start < item.end
    )
    .sort((a, b) => {
      if (a.id === activeItemId && b.id !== activeItemId) return -1;
      if (b.id === activeItemId && a.id !== activeItemId) return 1;
      if (a.start !== b.start) return a.start - b.start;
      return b.end - a.end;
    });

  // Resolve overlaps: prioritize activeItemId first, then earlier/longer ranges
  const chosen = [];
  for (const item of validItems) {
    const overlaps = chosen.some(
      (c) => item.start < c.end && item.end > c.start
    );
    if (!overlaps) {
      chosen.push(item);
    }
  }

  chosen.sort((a, b) => a.start - b.start);

  const segments = [];
  let cursor = 0;

  for (const item of chosen) {
    if (item.start > cursor) {
      segments.push({
        kind: 'plain',
        text: text.slice(cursor, item.start),
        start: cursor,
        end: item.start,
      });
    }
    segments.push({
      kind: 'highlight',
      text: text.slice(item.start, item.end),
      start: item.start,
      end: item.end,
      item,
    });
    cursor = item.end;
  }

  if (cursor < text.length) {
    segments.push({
      kind: 'plain',
      text: text.slice(cursor),
      start: cursor,
      end: text.length,
    });
  }

  return segments;
}
