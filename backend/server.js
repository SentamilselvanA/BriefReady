import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Load backend/.env before importing modules that read configuration.
dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });

const { default: createApp } = await import('./app.js');
const { config } = await import('./config.js');
const { logger } = await import('./utils/logger.js');

const app = createApp();

const server = app.listen(config.port, () => {
  logger.info('server_started', {
    port: config.port,
    aiConfigured: Boolean(config.groqApiKey),
    primaryModel: config.primaryModel,
    environment: config.nodeEnv,
  });
});

function shutdown(signal) {
  logger.info('server_stopping', { signal });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export default server;
