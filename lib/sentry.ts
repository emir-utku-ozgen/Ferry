import * as Sentry from "@sentry/nextjs";

/**
 * Thin wrapper over Sentry used by the failure-rate alerter (lib/monitoring.ts)
 * so the alerting logic stays decoupled from the SDK and easy to assert in
 * tests. When no DSN is configured, `Sentry.init` runs with `enabled: false`
 * (see sentry.server.config.ts), so `captureMessage` is a safe no-op — there
 * is no behaviour change for local dev / tests / a deployment without Sentry.
 */
export function reportAlert(route: string, message: string, code?: string): void {
  Sentry.captureMessage(message, {
    level: "error",
    tags: { kind: "failure-rate-alert", route, ...(code ? { code } : {}) },
  });
}
