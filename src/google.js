import { Platform } from 'react-native';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || '';
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || '';
const GENERIC_ERROR = 'Google sign-in did not work. Try again, or use your email.';

let cachedModule = null;
let configured = false;

// Load lazily so Expo Go and web (where the native module is absent) never crash.
// iPhone needs its own client ID, set when the app is built (app.config.js adds the matching
// return link). The native SDK crashes without it, so the button stays hidden until it is set.
function load() {
  if (Platform.OS !== 'android' && !(Platform.OS === 'ios' && IOS_CLIENT_ID)) return null;
  if (cachedModule) return cachedModule;
  try {
    const mod = require('@react-native-google-signin/google-signin');
    if (!mod?.GoogleSignin) return null;
    cachedModule = mod;
    return cachedModule;
  } catch {
    return null;
  }
}

function ensureConfigured(mod) {
  if (configured) return;
  mod.GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    ...(Platform.OS === 'ios' ? { iosClientId: IOS_CLIENT_ID } : {}),
    offlineAccess: false,
    scopes: ['email', 'profile'],
  });
  configured = true;
}

export function googleAvailable() {
  return Boolean(WEB_CLIENT_ID && load());
}

export async function getGoogleIdToken() {
  const mod = load();
  if (!mod || !WEB_CLIENT_ID) {
    throw new Error(GENERIC_ERROR);
  }
  ensureConfigured(mod);
  const { GoogleSignin, statusCodes, isSuccessResponse, isCancelledResponse } = mod;
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse ? isCancelledResponse(response) : response?.type === 'cancelled') {
      return null;
    }
    if (isSuccessResponse ? isSuccessResponse(response) : response?.type === 'success' || response?.idToken) {
      const idToken = response?.data?.idToken ?? response?.idToken;
      if (!idToken) throw new Error(GENERIC_ERROR);
      return idToken;
    }
    throw new Error(GENERIC_ERROR);
  } catch (err) {
    const code = err?.code;
    const sc = statusCodes || {};
    if (code && code === sc.SIGN_IN_CANCELLED) return null;
    if (code && code === sc.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new Error('Google Play services are missing or out of date. Update them or use your email.');
    }
    if (code && code === sc.NETWORK_ERROR) {
      throw new Error('No internet connection. Check your connection and try again.');
    }
    if (code && code === sc.IN_PROGRESS) {
      throw new Error('Google sign-in is already in progress. Please wait a moment.');
    }
    throw new Error(GENERIC_ERROR);
  }
}

export async function signOutGoogle() {
  const mod = load();
  if (!mod) return;
  try {
    await mod.GoogleSignin.signOut();
  } catch {
    // Best effort: ignore if not signed in with Google or native sign-out fails.
  }
}
