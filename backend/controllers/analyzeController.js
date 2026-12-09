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

function logResponseReturned(analysis, extra = {}) {
  logger.info('analysis.response_returned', {
    engine: analysis?.meta?.engine || 'unknown',
    model: analysis?.meta?.model || null,
    fallbackReason: analysis?.meta?.fallbackReason || null,
    groqCalled: Boolean(analysis?.meta?.groqCalled),
    latencyMs: analysis?.meta?.latencyMs ?? null,
    requirements: Array.isArray(analysis?.requirements) ? analysis.requirements.length : 0,
    ...extra,
  });
}

/**
 * Runs the AI-first pipeline, falling back to the deterministic rule engine
 * only when Groq is not configured, unavailable, times out, or returns an
 * invalid/empty response. Stage events are reported via onStage (used by the
 * streaming endpoint); fallback is always explicitly labelled in meta.
 */
async function runAnalysisPipeline(text, cfg, signal, onStage) {
  if (!cfg.groqApiKey) {
    onStage?.('fallback_started', { reason: 'AI_NOT_CONFIGURED' });
    logger.info('analysis.fallback_used', { reason: 'AI_NOT_CONFIGURED', groqCalled: false });
    return buildFallbackAnalysis(text, 'AI_NOT_CONFIGURED');
  }

  try {
    return await analyzeWithAI({
      text,
      apiKey: cfg.groqApiKey,
      primaryModel: cfg.primaryModel,
      fallbackModel: cfg.fallbackModel,
      timeoutMs: cfg.groqTimeoutMs,
      signal,
      onStage,
    });
  } catch (error) {
    const reason = error?.code || 'AI_PROVIDER_UNAVAILABLE';
    logger.warn('analysis.ai_failed', { code: reason, attempts: error?.attempts?.length || 0 });
    onStage?.('fallback_started', { reason });
    logger.info('analysis.fallback_used', { reason, groqCalled: true });
    return buildFallbackAnalysis(text, reason, error?.attempts || []);
  }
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
    logger.info('analysis.request_received', { textLength: text.length });

    const controller = new AbortController();
    const onClientClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.on('close', onClientClose);

    try {
      const analysis = await runAnalysisPipeline(text, cfg, controller.signal, undefined);
      logResponseReturned(analysis);
      return res.json(analysis);
    } finally {
      res.off('close', onClientClose);
    }
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/analyze/stream
 * Same AI-first pipeline as POST /api/analyze, but streams stage events
 * (Server-Sent Events) while Groq, Truth Guard, and the second pass run, then
 * a single final event carrying the completed analysis. Nothing is returned
 * as a completed result before the final event.
 */
export async function analyzeStream(req, res, next) {
  let text;
  try {
    ({ text } = validateAnalyzeBody(req.body));
  } catch (error) {
    return next(error);
  }

  const cfg = req.app.locals.config;
  logger.info('analysis.request_received', { textLength: text.length, stream: true });

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let finished = false;
  const send = (event) => {
    if (finished || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  const onStage = (stage, data = {}) => send({ type: 'stage', stage, ...data });

  const controller = new AbortController();
  const onClientClose = () => {
    if (!finished && !res.writableEnded) controller.abort();
  };
  res.on('close', onClientClose);

  send({ type: 'stage', stage: 'request_received' });

  try {
    const analysis = await runAnalysisPipeline(text, cfg, controller.signal, onStage);
    logResponseReturned(analysis, { stream: true });
    send({ type: 'final', result: analysis });
  } catch (error) {
    logger.error('analysis.stream_failed', { code: error?.code || 'UNKNOWN' });
    send({
      type: 'error',
      error: { code: error?.code || 'INTERNAL_ERROR', message: 'Analysis failed unexpectedly.' },
    });
  } finally {
    finished = true;
    res.off('close', onClientClose);
    if (!res.writableEnded) res.end();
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
