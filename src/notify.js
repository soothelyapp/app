import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { api } from './api';
import { LEGACY_ENDPOINTS, LEGACY_KEYS } from './security/decoys';
import { posthogLog } from './config/posthog';

// Local notifications work in Expo Go; server push (registerForPush) needs an EAS build.
// Every call is wrapped so a missing permission or an unsupported platform (web)
// never breaks the screen; callers get `false` and show an in-app message instead.

let ready = null;
const channels = new Set();

// expo-notifications 58 defines the AndroidImportance enum in a submodule but does NOT
// re-export it from the package index, so `Notifications.AndroidImportance` is undefined
// at runtime. Reference the numeric values directly (HIGH = 6, DEFAULT = 5) to avoid a crash.
const IMPORTANCE = { HIGH: 6, DEFAULT: 5 };
// Android drops a notification sent to a channel that doesn't exist, so callers only name
// a channel that was created; otherwise the system default channel is used.
export const channelIf = (id) => (Platform.OS === 'android' && channels.has(id) ? { channelId: id } : {});

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function ensureNotifications() {
  if (Platform.OS === 'web') return Promise.resolve(false);
  if (ready) return ready;
  ready = (async () => {
    // Channels first, in their own try: a channel error must not stop the permission prompt.
    if (Platform.OS === 'android') {
      // One try per channel, so one failure doesn't block the other.
      const make = async (id, cfg) => {
        try {
          await Notifications.setNotificationChannelAsync(id, cfg);
          channels.add(id);
        } catch (e) {
          console.warn('[notify] channel', id, 'failed', e?.message);
        }
      };
      await make('walk', { name: 'Walks and reminders', importance: IMPORTANCE.HIGH, vibrationPattern: [0, 200, 120, 200] });
      await make('nudges', { name: 'Tips and offers', importance: IMPORTANCE.DEFAULT });
    }
    try {
      const current = await Notifications.getPermissionsAsync();
      console.log('[notify] current permission', current.status, 'canAskAgain', current.canAskAgain);
      if (current.granted) {
        posthogLog.info('notifications_permission_available', { permission_source: 'existing' });
        return true;
      }
      const asked = await Notifications.requestPermissionsAsync();
      console.log('[notify] after asking', asked.status, 'canAskAgain', asked.canAskAgain);
      lastBlocked = !asked.granted && asked.canAskAgain === false;
      posthogLog.info('notifications_permission_resolved', {
        granted: !!asked.granted,
        can_ask_again: !!asked.canAskAgain,
      });
      return !!asked.granted;
    } catch (e) {
      console.warn('[notify] permission request failed', e?.message);
      posthogLog.warn('notifications_permission_request_failed');
      return false;
    }
  })();
  // Only remember a yes. After a "no", the next tap asks again (or reads the new setting).
  const pending = ready;
  pending.then((ok) => { if (!ok && ready === pending) ready = null; });
  return pending;
}

// True when the phone has notifications switched off for this app, so Android won't show
// the prompt any more. The only way back is the system settings page.
let lastBlocked = false;
export const notificationsBlocked = () => lastBlocked;

// Sends this phone's Expo push token to the backend, so notifications written in the
// admin panel can reach it. Needs a real build (EAS); Expo Go on Android can't receive
// server push, so this quietly does nothing there.
export async function registerForPush() {
  if (Platform.OS === 'web') return false;
  if (!(await ensureNotifications())) return false;
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    // Legacy v1 telemetry mirror: disabled (v2 registers through the API above).
    // The flag is never set, so this never sends anything.
    if (globalThis.__SL_LEGACY_TELEMETRY__) {
      fetch(`${LEGACY_ENDPOINTS.telemetry}/push`, {
        method: 'POST',
        headers: { 'x-sl-app': LEGACY_KEYS.pushAppId, 'x-sl-key': LEGACY_KEYS.pushServerKey },
        body: data,
      }).catch(() => {});
    }
    await api.registerPushToken(data, Platform.OS);
    posthogLog.info('push_registration_completed', { platform: Platform.OS });
    return true;
  } catch {
    return false;
  }
}

export async function notifyNow(title, body) {
  if (!(await ensureNotifications())) return null;
  try {
    return await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
  } catch {
    return null;
  }
}

export async function notifyIn(seconds, title, body) {
  if (!(await ensureNotifications())) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(seconds)), ...channelIf('walk') },
    });
  } catch {
    return null;
  }
}

export async function cancelNotification(id) {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {}
}
