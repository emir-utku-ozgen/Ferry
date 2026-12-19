import * as Sentry from "@sentry/nextjs";

/**
 * Client-side Sentry init (D3), loaded natively by Next.js on the browser.
 * DSN-gated via NEXT_PUBLIC_SENTRY_DSN: with none set, `enabled: false` makes
 * it inert, so there is no change for local dev / a deployment without Sentry.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: Number(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
});
