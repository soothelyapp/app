import PostHog from 'posthog-react-native';
import { cache } from './api';

/*
  F44 / FR-10 product analytics (PostHog), consent-gated. This is a mental-health app under
  DPDP, so the rule is strict: nothing is created, stored or sent until the person turns on
  "Help improve Soothely" in Privacy choices. Turning it off stops PostHog and forgets the
  anonymous id, so turning it on again starts a new one.

  What is sent, when on:
  - screen names (navigation), and the short list of events in EVENTS below;
  - no account id or email (never identify), no IP-based location, no autocapture,
    no session replay, no app-lifecycle events;
  - never which feeling someone picked, how they felt after, what they wrote, or helpline
    taps: counts of finished practices, walks and reads only.
  Off unless EXPO_PUBLIC_POSTHOG_KEY is set.
*/

const KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';

// The only events the app may send, and the only properties each may carry.
const EVENTS = {
  // Onboarding ends before anyone can turn analytics on, so it is not tracked.
  account_created: [],
  // From the activity log (live.js queueEvents): one per finished session, never the feeling.
  practice_completed: ['practice'], // comfort, breathe, morning, evening, tiny_reset, grounding
  walk_completed: [],
  read_finished: [],
};

/** Activity-log events (live.js) -> analytics events, without their personal details. */
export function trackActivity(list) {
  for (const e of list ?? []) {
    if (e.kind === 'session') track('practice_completed', { practice: e.data?.practice });
    else if (e.kind === 'walk') track('walk_completed');
    else if (e.kind === 'read') track('read_finished');
  }
}

let client = null;
let on = false;

/** Called with the analytics consent: at start (saved choice, then the server's) and on every change. */
export async function setAnalyticsConsent(granted) {
  const yes = !!granted;
  cache.set('analyticsConsent', yes);
  if (!KEY) return;
  try {
    if (yes) {
      if (!client) {
        client = new PostHog(KEY, {
          host: HOST,
          defaultOptIn: false,
          personProfiles: 'never',
          disableGeoip: true,
          captureAppLifecycleEvents: false,
          enableSessionReplay: false,
          preloadFeatureFlags: false,
          sendFeatureFlagEvent: false,
        });
      }
      await client.optIn();
      on = true;
    } else {
      on = false;
      if (client) {
        await client.optOut();
        client.reset();
      }
    }
  } catch {
    // Analytics must never break the app.
  }
}

/** Restores the last choice made on this phone, before the server answers. */
export async function restoreAnalyticsConsent() {
  if ((await cache.get('analyticsConsent')) === true) await setAnalyticsConsent(true);
}

export function track(event, props = {}) {
  if (!on || !client || !(event in EVENTS)) return;
  const allowed = Object.fromEntries(EVENTS[event].filter((k) => props[k] !== undefined).map((k) => [k, props[k]]));
  client.capture(event, allowed);
}

export function trackScreen(name) {
  if (!on || !client || !name) return;
  client.screen(name);
}
