import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

/*
  F44 crash and error reports for the app (Sentry). Off unless EXPO_PUBLIC_SENTRY_DSN is set,
  and off in development so local mistakes don't fill the project.

  Personal data never leaves the phone (DPDP, PRD §6), matching the backend's rules
  (backend/src/lib/monitoring.ts):
  - no user, no IP address (sendDefaultPii off), no screenshots or view trees;
  - no request bodies, headers or query strings;
  - emails, sign-in tokens and 6-digit codes are blanked out of messages and breadcrumbs;
  - console breadcrumbs are dropped (they can hold anything).
  Errors only: no performance tracing, no session replay.
*/

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
let started = false;

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const JWT = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const BEARER = /Bearer\s+[\w.-]+/gi;
const CODE = /\b\d{6}\b/g;

export const scrubText = (s) =>
  typeof s === 'string' ? s.replace(JWT, '[token]').replace(BEARER, 'Bearer [token]').replace(EMAIL, '[email]').replace(CODE, '[code]') : s;
const withoutQuery = (url) => (typeof url === 'string' ? url.split('?')[0].split('#')[0] : url);

function scrubEvent(event) {
  delete event.user;
  delete event.extra;
  if (event.request) event.request = { method: event.request.method, url: withoutQuery(event.request.url) };
  if (event.message) event.message = scrubText(event.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
    for (const frame of ex.stacktrace?.frames ?? []) delete frame.vars;
  }
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map(scrubBreadcrumb).filter(Boolean);
  return event;
}

function scrubBreadcrumb(b) {
  if (!b || b.category === 'console') return null;
  const out = { ...b, message: scrubText(b.message) };
  if (b.data) {
    out.data = {};
    for (const key of ['method', 'status_code', 'url', 'from', 'to']) {
      if (b.data[key] !== undefined) out.data[key] = key === 'url' ? withoutQuery(b.data[key]) : b.data[key];
    }
  }
  return out;
}

/** Starts Sentry once, at app start. Does nothing without a DSN or in development. */
export function initMonitoring() {
  if (started || !DSN || __DEV__) return;
  started = true;
  Sentry.init({
    dsn: DSN,
    environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT || 'preview',
    release: `soothely@${Constants.expoConfig?.version ?? '0.0.0'}`,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    maxBreadcrumbs: 40,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  });
}

/** Reports a crash caught by the error boundary (screens/Status.js). */
export function reportCrash(error, componentStack) {
  if (!started) return;
  Sentry.withScope((scope) => {
    if (componentStack) scope.setContext('react', { componentStack: scrubText(componentStack) });
    Sentry.captureException(error);
  });
}
