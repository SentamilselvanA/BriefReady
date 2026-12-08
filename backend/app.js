import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { loadConfig } from './config.js';
import analyzeRoutes from './routes/analyzeRoutes.js';
import { AppError, ERROR_CODES, toErrorResponse, appError } from './utils/errorMapper.js';
import { logger } from './utils/logger.js';

/**
 * Creates the Express application. Configuration can be overridden for tests.
 * @param {object} [configOverrides]
 */
export function createApp(configOverrides = {}) {
  const cfg = { ...loadConfig(process.env), ...configOverrides };
  const app = express();

  app.disable('x-powered-by');
  if (cfg.nodeEnv === 'production') {
    app.set('trust proxy', 1);
  }
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server and same-origin requests without an Origin header.
        if (!origin) return callback(null, true);
        if (cfg.allowedOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
      maxAge: 600,
    })
  );

  app.use(express.json({ limit: '64kb' }));

  const limiter = rateLimit({
    windowMs: cfg.rateLimitWindowMs,
    max: cfg.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      res.status(429).json(toErrorResponse(appError(ERROR_CODES.RATE_LIMIT)));
    },
  });

  app.use('/api', limiter, analyzeRoutes);

  app.use((req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Endpoint not found.' },
    });
  });

  // Central error handler. Never leaks stack traces, request text, or secrets.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (error instanceof AppError) {
      return res.status(error.status).json(toErrorResponse(error));
    }
    if (error?.type === 'entity.too.large') {
      return res.status(413).json(
        toErrorResponse(appError(ERROR_CODES.VALIDATION, 'Payload too large.'))
      );
    }
    if (error instanceof SyntaxError && error.status === 400) {
      return res.status(400).json(
        toErrorResponse(appError(ERROR_CODES.VALIDATION, 'Malformed JSON body.'))
      );
    }
    logger.error('unhandled_error', { name: error?.name || 'Error' });
    return res.status(500).json(toErrorResponse(error));
  });

  app.locals.config = cfg;
  return app;
}

export default createApp;
