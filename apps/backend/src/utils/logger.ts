/**
 * @file utils/logger.ts
 * @description Structured JSON logger using Pino.
 * Pino supports logger.info({ key: val }, 'message') style natively.
 * Outputs JSON in production, pretty-printed in development.
 */

import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  enabled: process.env.NODE_ENV !== 'test',
  base: {
    service: 'iith-fees-api',
    pid: process.pid,
  },
  transport:
    process.env.NODE_ENV !== 'production'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        }
      : undefined,
  timestamp: pino.stdTimeFunctions.isoTime,
  serializers: {
    err: pino.stdSerializers.err,
    error: pino.stdSerializers.err,
  },
  redact: {
    paths: ['*.password', '*.passwordHash', '*.token', '*.secret', '*.authorization'],
    censor: '[REDACTED]',
  },
});

/** Morgan-compatible stream for HTTP request logging */
export const httpLogger = {
  write: (message: string) => logger.info(message.trim()),
};
