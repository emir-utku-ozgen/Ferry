import * as Sentry from "@sentry/nextjs";

/**
 * Next.js instrumentation hook (D3). Loads the runtime-appropriate Sentry
 * init on startup and forwards nested React Server Component / route errors to
 * Sentry via `onRequestError`. All of this is a no-op until SENTRY_DSN is set
 * (see sentry.server.config.ts) — native Next hooks, no build-time plugin.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
