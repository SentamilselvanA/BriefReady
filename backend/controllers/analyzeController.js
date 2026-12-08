import { validateAnalyzeBody, validateReplyBody } from '../validators/requestValidator.js';
import { analyzeWithAI, buildFallbackAnalysis } from '../services/requirementAnalyzer.js';
import { analyzeReplyWithAI } from '../services/replyAnalyzer.js';
import { processClientReply } from '../../src/services/replyProcessor.js';
import { logger } from '../utils/logger.js';

function fallbackReply(replyText, requirements, fallbackReason, attempts = []) {
  const result = processClientReply(replyText, requirements);
  return {
    ...result,
    meta: {
      engine: 'fallback',
      model: null,
      aiAttempted: attempts.length > 0 || fallbackReason !== 'LOCAL_RULE_ENGINE',
      aiSucceeded: false,
      fallbackReason,
      fallbackAttempts: attempts,
      aiSecondPass: false,
      generatedAt: new Date().toISOString(),
    },
  };
}

/**
 * GET /api/health
 * Returns non-sensitive provider configuration and readiness information.
 */
export function health(req, res) {
  const cfg = req.app.locals.config;
  res.json({
    status: 'ok',
    aiConfigured: Boolean(cfg.groqApiKey),
    primaryModel: cfg.primaryModel,
    fallbackModel: cfg.fallbackModel,
    verificationMode: 'deterministic-second-pass',
    aiSecondPass: false,
    timestamp: new Date().toISOString(),
  });
}

/**
 * POST /api/analyze
 * Hybrid analysis with automatic deterministic fallback.
 */
export async function analyze(req, res, next) {
  try {
    const { text } = validateAnalyzeBody(req.body);
    const cfg = req.app.locals.config;

    if (!cfg.groqApiKey) {
      return res.json(buildFallbackAnalysis(text, 'AI_NOT_CONFIGURED'));
    }

    const controller = new AbortController();
    const onClientClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.on('close', onClientClose);

    try {
      const analysis = await analyzeWithAI({
        text,
        apiKey: cfg.groqApiKey,
        primaryModel: cfg.primaryModel,
        fallbackModel: cfg.fallbackModel,
        timeoutMs: cfg.groqTimeoutMs,
        signal: controller.signal,
      });
      return res.json(analysis);
    } catch (error) {
      logger.warn('analysis.ai_failed', { code: error?.code || 'UNKNOWN' });
      return res.json(
        buildFallbackAnalysis(
          text,
          error?.code || 'AI_PROVIDER_UNAVAILABLE',
          error?.attempts || []
        )
      );
    } finally {
      res.off('close', onClientClose);
    }
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/analyze/reply
 * Semantic reply matching with automatic deterministic fallback.
 */
export async function analyzeReply(req, res, next) {
  try {
    const { replyText, requirements } = validateReplyBody(req.body);
    const cfg = req.app.locals.config;

    if (!cfg.groqApiKey) {
      return res.json(fallbackReply(replyText, requirements, 'AI_NOT_CONFIGURED'));
    }

    const controller = new AbortController();
    const onClientClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.on('close', onClientClose);

    try {
      const result = await analyzeReplyWithAI({
        replyText,
        requirements,
        apiKey: cfg.groqApiKey,
        primaryModel: cfg.primaryModel,
        fallbackModel: cfg.fallbackModel,
        timeoutMs: cfg.groqTimeoutMs,
        signal: controller.signal,
      });
      return res.json(result);
    } catch (error) {
      logger.warn('reply.ai_failed', { code: error?.code || 'UNKNOWN' });
      return res.json(
        fallbackReply(
          replyText,
          requirements,
          error?.code || 'AI_PROVIDER_UNAVAILABLE',
          error?.attempts || []
        )
      );
    } finally {
      res.off('close', onClientClose);
    }
  } catch (error) {
    return next(error);
  }
}
