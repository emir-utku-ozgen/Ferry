import * as Sentry from "@sentry/nextjs";

/**
 * Edge-runtime Sentry init (middleware / any edge routes), loaded by
 * instrumentation.ts's register(). DSN-gated, same as the server config.
 */
const dsn = process.env.SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
});
