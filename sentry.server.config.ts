import * as Sentry from "@sentry/nextjs";

/**
 * Server-side Sentry init (Node runtime), loaded by instrumentation.ts's
 * register(). DSN-gated: with no SENTRY_DSN, `enabled: false` makes every
 * Sentry call a no-op, so this is inert for local dev / tests / a deployment
 * that hasn't wired Sentry yet. Set SENTRY_DSN in the environment to activate.
 */
const dsn = process.env.SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
});
