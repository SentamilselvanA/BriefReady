import { GROQ_MODEL_AUTO } from './services/groqModels.js';

function toInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function toBool(value, fallback = false) {
  if (value == null) return fallback;
  return /^(?:1|true|yes|on)$/i.test(String(value));
}

/**
 * Reads server configuration from environment variables. Secrets are kept on
 * the server and are never serialized into API responses.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {object}
 */
export function loadConfig(env = process.env) {
  const allowedOrigins = String(env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    port: toInt(env.PORT, 5000),
    groqApiKey: env.GROQ_API_KEY || '',
    primaryModel: env.GROQ_MODEL || GROQ_MODEL_AUTO,
    fallbackModel: env.GROQ_FALLBACK_MODEL || GROQ_MODEL_AUTO,
    groqTimeoutMs: toInt(env.GROQ_TIMEOUT_MS, 25000),
    allowedOrigins,
    rateLimitWindowMs: toInt(env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    rateLimitMax: toInt(env.RATE_LIMIT_MAX, 30),
    enableAiVerifier: toBool(env.ENABLE_AI_VERIFIER, false),
    nodeEnv: env.NODE_ENV || 'development',
  };
}

export const config = loadConfig();
