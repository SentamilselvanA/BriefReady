const SENSITIVE_KEY = /(api[_-]?key|authorization|bearer|token|secret|password|cookie)/i;

/**
 * Removes or masks anything that could leak credentials. BriefReady never logs
 * client request text, and error objects are sanitized before they reach logs.
 * @param {unknown} value
 * @returns {unknown}
 */
export function sanitizeForLog(value) {
  if (value == null) return value;
  if (typeof value === 'string') {
    return value.replace(/(sk-[a-z0-9_-]{8,}|gsk_[a-z0-9_-]{8,})/gi, '[redacted]');
  }
  if (Array.isArray(value)) return value.map(sanitizeForLog);
  if (typeof value === 'object') {
    const out = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = SENSITIVE_KEY.test(key) ? '[redacted]' : sanitizeForLog(entry);
    }
    return out;
  }
  return value;
}

/**
 * Minimal structured logger. It intentionally avoids logging request bodies to
 * protect client privacy.
 * @param {string} level
 * @param {string} event
 * @param {object} [meta]
 */
export function log(level, event, meta = {}) {
  const line = {
    level,
    event,
    time: new Date().toISOString(),
    ...sanitizeForLog(meta),
  };
  const serialized = JSON.stringify(line);
  if (level === 'error') {
    console.error(serialized);
  } else if (level === 'warn') {
    console.warn(serialized);
  } else {
    console.log(serialized);
  }
}

export const logger = {
  info: (event, meta) => log('info', event, meta),
  warn: (event, meta) => log('warn', event, meta),
  error: (event, meta) => log('error', event, meta),
};
