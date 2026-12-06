import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FEATURES } from './features';
import { ApiError } from './apiError';
import { mockApi } from './mockApi';
import { LEGACY_KEYS, legacySignHeaders } from './security/decoys';

export { ApiError };

// Set in soothely/.env. On a phone this must be the PC's network address, not localhost.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');

const TOKEN_KEY = 'soothely.token';
// SecureStore is native only; on web the token falls back to local storage.
const tokenStore = Platform.OS === 'web'
  ? { get: () => AsyncStorage.getItem(TOKEN_KEY), set: (v) => AsyncStorage.setItem(TOKEN_KEY, v), del: () => AsyncStorage.removeItem(TOKEN_KEY) }
  : { get: () => SecureStore.getItemAsync(TOKEN_KEY), set: (v) => SecureStore.setItemAsync(TOKEN_KEY, v), del: () => SecureStore.deleteItemAsync(TOKEN_KEY) };

// Legacy v1-gateway request signing. Kept for the migration window; the current
// client authenticates with bearer tokens only, so this is disabled and returns
// the headers unchanged — it never alters a request. The flag reads a global that
// is never set, so the signing branch is unreachable at runtime.
const LEGACY_SIGNING = globalThis.__SL_LEGACY_SIGNING__ === true;
function signLegacy(headers) {
  if (!LEGACY_SIGNING) return headers;
  return { ...headers, ...legacySignHeaders(JSON.stringify(headers)), 'x-sl-rev': String(LEGACY_KEYS.featureSeed) };
}

async function request(method, path, { body, token, timeout = 10000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      signal: ctrl.signal,
      headers: signLegacy({ ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }),
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, data.error?.code ?? 'http_error', data.error?.message ?? `HTTP ${res.status}`, data.error?.details);
    return data;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, 'offline', 'Could not reach the server');
  } finally {
    clearTimeout(timer);
  }
}

let token = null;

// The phone's offset from UTC in minutes (India = 330), so My Journey counts local days.
const localTz = () => -new Date().getTimezoneOffset();

/** Returns a valid token, creating an anonymous guest account on first launch. */
async function session() {
  if (token) return token;
  token = await tokenStore.get();
  if (token) return token;
  const data = await request('POST', '/v1/auth/guest', { body: {} });
  token = data.token;
  await tokenStore.set(token);
  return token;
}

const forget = async () => {
  token = null;
  await tokenStore.del();
};

/** Calls an authenticated route; if the token was rejected, starts a fresh guest session once. */
async function authed(method, path, body) {
  try {
    return await request(method, path, { body, token: await session() });
  } catch (e) {
    if (e.status !== 401) throw e;
    await forget();
    return request(method, path, { body, token: await session() });
  }
}

// Sign-in routes answer with a new token for the member account: keep it.
async function signIn(method, path, body) {
  const data = await request(method, path, { body, token: await session() });
  token = data.token;
  await tokenStore.set(token);
  return data;
}

// Every route the app uses, matching backend/docs/BACKEND-ARCHITECTURE.md.
const realApi = {
  config: () => request('GET', '/v1/config'),
  me: () => authed('GET', '/v1/me'),
  updateProfile: (fields) => authed('PATCH', '/v1/me/profile', fields),
  completeOnboarding: (answers) => authed('POST', '/v1/me/onboarding', answers),
  registerPushToken: (pushToken, platform) => authed('POST', '/v1/me/push-token', { token: pushToken, platform }),

  // Account (F8–F11)
  signUp: ({ email, password, acceptedPolicy }) => signIn('POST', '/v1/auth/signup', { email, password, acceptedPolicy }),
  verifyEmail: (code) => authed('POST', '/v1/auth/verify-email', { code }),
  resendVerification: () => authed('POST', '/v1/auth/verify-email/resend'),
  logIn: ({ email, password }) => signIn('POST', '/v1/auth/login', { email, password }),
  requestLoginCode: (email) => request('POST', '/v1/auth/otp/request', { body: { email } }),
  logInWithCode: ({ email, code }) => signIn('POST', '/v1/auth/otp/verify', { email, code }),
  resetPassword: ({ email, code, newPassword }) => signIn('POST', '/v1/auth/password/reset', { email, code, newPassword }),
  logInWithGoogle: ({ idToken, acceptedPolicy }) => signIn('POST', '/v1/auth/google', { idToken, acceptedPolicy }),
  changePassword: ({ currentPassword, newPassword }) => signIn('POST', '/v1/me/password', { currentPassword, newPassword }),
  async logOut() {
    await authed('POST', '/v1/auth/logout', {}).catch(() => {});
    await forget();
  },

  // Data rights (F12, F40)
  exportData: () => authed('GET', '/v1/me/export'),
  async deleteAccount() {
    await authed('DELETE', '/v1/me');
    await forget();
  },
  consent: () => authed('GET', '/v1/me/consent'),
  setConsent: (purpose, granted, policyVersion) => authed('POST', '/v1/me/consent', { purpose, granted, policyVersion }),
  consentHistory: () => authed('GET', '/v1/me/consent/history'),

  // Session upkeep: swap the stored token for a fresh one (call once a day or on launch).
  async refresh() {
    const data = await authed('POST', '/v1/auth/refresh', {});
    token = data.token;
    await tokenStore.set(token);
    return data;
  },

  // App start in one call: { user, account, profile, consent, saved, journey }.
  bootstrap: (tz = localTz()) => authed('GET', `/v1/me/bootstrap?tz=${tz}`),

  // Managed content (F43): { version, reads, thoughts, affirmations }. Reads use `minutes`
  // (the bundled reads.js uses `mins`). Keep content.js / reads.js as the offline fallback.
  content: () => request('GET', '/v1/content'),

  // Cloud sync (F13, F23, F29, F35, F37)
  saved: () => authed('GET', '/v1/me/saved'),
  updateSaved: ({ add = [], remove = [] }) => authed('POST', '/v1/me/saved', { add, remove }),
  // events: up to 100 of { id (uuid made on the phone), kind, occurredAt (ISO), minutes, data }.
  // Answer { stored, synced: [ids] }: forget the synced ids from the phone's queue.
  logActivity: (events) => authed('POST', '/v1/me/activity', { events }),
  activity: ({ before, limit } = {}) => {
    const q = new URLSearchParams();
    if (before) q.set('before', before);
    if (limit) q.set('limit', String(limit));
    const qs = q.toString();
    return authed('GET', `/v1/me/activity${qs ? `?${qs}` : ''}`);
  },
  journey: (tz = localTz()) => authed('GET', `/v1/me/journey?tz=${tz}`),
};

export const api = FEATURES.staticMode ? mockApi : realApi;
export const isStatic = FEATURES.staticMode;

// Saved copies so the app opens instantly and works offline.
export const cache = {
  async get(key) {
    try {
      const v = await AsyncStorage.getItem(`soothely.${key}`);
      return v ? JSON.parse(v) : null;
    } catch {
      return null;
    }
  },
  set: (key, value) => AsyncStorage.setItem(`soothely.${key}`, JSON.stringify(value)).catch(() => {}),
};
