import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError } from './apiError';
import { AGES } from './options';

/*
  Static mode (FEATURES.staticMode): the same calls as the real API, answered on the phone.
  Data is kept in local storage, so it survives a reload. Answers and error codes follow the
  backend, so screens behave the same once the real server is connected.
  - Every email code is DEMO_CODE.
  - A sample account exists: demo@soothely.app / calm-password-1.
*/

export const DEMO_CODE = '123456';
export const POLICY_VERSION = '2026-11-27';
const KEY = 'soothely.static-db';
const PURPOSES = ['privacy', 'analytics', 'marketing_email'];

const wait = (ms = 450) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const fail = (status, code, message) => {
  throw new ApiError(status, code, message);
};

const blankProfile = () => ({
  name: null, gender: null, ageRange: null, goal: null, tone: null, voice: null, palette: null, themeMode: null,
  helps: [], experienceMode: null, music: true, reminders: false,
  adultConfirmed: false, onboardingCompleted: false, onboardingCompletedAt: null, updatedAt: now(),
});

const fresh = () => ({
  userId: 'guest-local',
  profile: blankProfile(),
  account: null, // { email, emailVerified, hasPassword, google }
  consents: [],
  // Accounts that "exist on the server", for log-in and the email_taken check.
  accounts: {
    'demo@soothely.app': {
      password: 'calm-password-1',
      account: { email: 'demo@soothely.app', emailVerified: true, hasPassword: true, google: false },
      profile: { ...blankProfile(), name: 'Demo', goal: 'sleep', ageRange: '25-34', adultConfirmed: true, onboardingCompleted: true, onboardingCompletedAt: now() },
      consents: [{ purpose: 'privacy', granted: true, policyVersion: POLICY_VERSION, at: now() }],
    },
  },
});

let db = null;
async function load() {
  if (db) return db;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    db = raw ? JSON.parse(raw) : fresh();
  } catch {
    db = fresh();
  }
  return db;
}
const save = () => AsyncStorage.setItem(KEY, JSON.stringify(db)).catch(() => {});

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cleanEmail = (e) => {
  const v = String(e ?? '').trim().toLowerCase();
  if (!EMAIL.test(v)) fail(400, 'invalid_input', 'Enter a valid email address.');
  return v;
};
const checkPassword = (p) => {
  if (!p || p.length < 8) fail(400, 'invalid_input', 'Use at least 8 characters.');
  if (p.length > 72) fail(400, 'invalid_input', 'Use at most 72 characters.');
};
const checkCode = (code) => {
  if (String(code).trim() !== DEMO_CODE) fail(400, 'invalid_code', 'That code is wrong or has expired. Ask for a new one.');
};
const requirePolicy = (v) => {
  if (!v) fail(400, 'consent_required', 'Please agree to the privacy policy and terms to create an account.');
  if (v !== POLICY_VERSION) fail(409, 'policy_outdated', 'The privacy policy has changed. Please review the new version.');
};
const UNDER_18 = new Set(['under-18', 'under18', '<18']);
const assertAdult = (body) => {
  if ((body?.ageRange && UNDER_18.has(String(body.ageRange).toLowerCase())) || body?.confirmAdult === false) {
    fail(403, 'under_18', 'Soothely is for adults aged 18 and over.');
  }
};

const current = () => {
  const out = {};
  for (const p of PURPOSES) {
    const r = [...db.consents].reverse().find((c) => c.purpose === p);
    out[p] = r ? { granted: r.granted, version: r.policyVersion, at: r.at } : { granted: false, version: null, at: null };
  }
  return out;
};
const consentView = () => ({
  policyVersion: POLICY_VERSION,
  needsPrivacyConsent: !(current().privacy.granted && current().privacy.version === POLICY_VERSION),
  consents: current(),
});

const sessionBody = () => ({
  token: 'static-token',
  user: { id: db.userId, kind: db.account ? 'member' : 'guest' },
  account: db.account,
  profile: db.profile,
});

// Keeps the stored copy of the signed-in account in step with the live one.
const syncAccount = () => {
  if (!db.account) return;
  const stored = db.accounts[db.account.email];
  if (stored) Object.assign(stored, { account: db.account, profile: db.profile, consents: db.consents });
};

// Signing in to an existing account: the guest's answers carry over only if the account never onboarded.
function adopt(email) {
  const stored = db.accounts[email];
  const guestProfile = db.profile;
  db.userId = `member-${email}`;
  db.account = { ...stored.account };
  db.profile = stored.profile.onboardingCompleted || !guestProfile.onboardingCompleted ? { ...stored.profile } : { ...guestProfile };
  if (!db.profile.adultConfirmed && guestProfile.adultConfirmed) db.profile.adultConfirmed = true;
  db.consents = [...stored.consents, ...db.consents];
}

const ALLOWED = new Set(['name', 'gender', 'ageRange', 'goal', 'tone', 'voice', 'palette', 'themeMode', 'helps', 'experienceMode', 'music', 'reminders', 'confirmAdult']);
function applyProfile(fields) {
  for (const k of Object.keys(fields ?? {})) if (!ALLOWED.has(k)) fail(400, 'invalid_input', `Unknown field ${k}`);
  if (fields.ageRange && !AGES.some(([k]) => k === fields.ageRange)) fail(400, 'invalid_input', 'Unknown age range');
  const { confirmAdult, ...rest } = fields;
  db.profile = { ...db.profile, ...rest, ...(confirmAdult ? { adultConfirmed: true } : {}), updatedAt: now() };
}

export const mockApi = {
  async config() {
    await wait(150);
    return { policyVersion: POLICY_VERSION, minimumAge: 18, appStatus: { maintenance: false, until: null, minAppVersion: '1.0.0' } };
  },
  async me() {
    await load();
    await wait(150);
    return { user: { id: db.userId, kind: db.account ? 'member' : 'guest' }, account: db.account, profile: db.profile };
  },
  async updateProfile(fields) {
    await load();
    assertAdult(fields);
    applyProfile(fields);
    syncAccount();
    await save();
    return { profile: db.profile };
  },
  async completeOnboarding(answers) {
    await load();
    await wait();
    assertAdult(answers);
    if (!answers?.confirmAdult && !db.profile.adultConfirmed) fail(400, 'age_confirmation_required', 'Confirm you are 18 or over to continue.');
    applyProfile(answers);
    db.profile = { ...db.profile, onboardingCompleted: true, onboardingCompletedAt: db.profile.onboardingCompletedAt ?? now() };
    syncAccount();
    await save();
    return { profile: db.profile };
  },
  async registerPushToken() {
    return {};
  },

  /* ---------- Account ---------- */

  async signUp({ email, password, acceptedPolicy }) {
    await load();
    await wait();
    const e = cleanEmail(email);
    checkPassword(password);
    requirePolicy(acceptedPolicy);
    if (db.account) fail(409, 'already_signed_in', 'You are already signed in.');
    if (db.accounts[e]) fail(409, 'email_taken', 'An account with this email already exists. Log in instead.');
    db.userId = `member-${e}`;
    db.account = { email: e, emailVerified: false, hasPassword: true, google: false };
    db.consents.push({ purpose: 'privacy', granted: true, policyVersion: acceptedPolicy, at: now() });
    db.accounts[e] = { password, account: db.account, profile: db.profile, consents: db.consents };
    await save();
    return sessionBody();
  },
  async verifyEmail(code) {
    await load();
    await wait();
    if (!db.account) fail(401, 'unauthorized', 'Sign-in required');
    checkCode(code);
    db.account = { ...db.account, emailVerified: true };
    syncAccount();
    await save();
    return { account: db.account };
  },
  async resendVerification() {
    await wait();
    return { sent: true };
  },
  async logIn({ email, password }) {
    await load();
    await wait();
    const e = String(email ?? '').trim().toLowerCase();
    const stored = db.accounts[e];
    if (!stored || !stored.password || stored.password !== password) fail(401, 'invalid_login', 'Wrong email or password.');
    adopt(e);
    syncAccount();
    await save();
    return sessionBody();
  },
  async requestLoginCode(email) {
    cleanEmail(email);
    await wait();
    return { sent: true };
  },
  async logInWithCode({ email, code }) {
    await load();
    await wait();
    const e = cleanEmail(email);
    if (!db.accounts[e]) fail(400, 'invalid_code', 'That code is wrong or has expired. Ask for a new one.');
    checkCode(code);
    adopt(e);
    db.account.emailVerified = true;
    syncAccount();
    await save();
    return sessionBody();
  },
  async resetPassword({ email, code, newPassword }) {
    await load();
    await wait();
    const e = cleanEmail(email);
    checkPassword(newPassword);
    if (!db.accounts[e]) fail(400, 'invalid_code', 'That code is wrong or has expired. Ask for a new one.');
    checkCode(code);
    db.accounts[e].password = newPassword;
    db.accounts[e].account.hasPassword = true;
    adopt(e);
    syncAccount();
    await save();
    return sessionBody();
  },
  async logInWithGoogle({ acceptedPolicy } = {}) {
    await load();
    await wait(700);
    const e = 'you@gmail.com';
    if (!db.accounts[e]) {
      requirePolicy(acceptedPolicy);
      db.accounts[e] = { password: null, account: { email: e, emailVerified: true, hasPassword: false, google: true }, profile: blankProfile(), consents: [{ purpose: 'privacy', granted: true, policyVersion: acceptedPolicy, at: now() }] };
    }
    adopt(e);
    syncAccount();
    await save();
    return sessionBody();
  },
  async changePassword({ currentPassword, newPassword }) {
    await load();
    await wait();
    if (!db.account) fail(401, 'unauthorized', 'Sign-in required');
    const stored = db.accounts[db.account.email];
    if (stored.password && stored.password !== currentPassword) fail(401, 'wrong_password', 'Your current password is wrong.');
    checkPassword(newPassword);
    stored.password = newPassword;
    db.account = { ...db.account, hasPassword: true };
    syncAccount();
    await save();
    return sessionBody();
  },
  async logOut() {
    await load();
    await wait(250);
    syncAccount();
    // Like the server: the phone gets a fresh guest; the account stays on the "server".
    Object.assign(db, { userId: 'guest-local', profile: blankProfile(), account: null, consents: [] });
    await save();
  },

  /* ---------- Data rights ---------- */

  async exportData() {
    await load();
    await wait(700);
    if (!db.account) fail(403, 'no_account', 'Sign in to export your data. As a guest, your data stays on this phone.');
    return {
      about: 'Everything Soothely stores about you on its servers. Data kept only on your phone is not included.',
      exportedAt: now(),
      user: { id: db.userId, kind: 'member' },
      account: { email: db.account.email, emailVerified: db.account.emailVerified },
      profile: db.profile,
      favourites: [],
      history: [],
      consents: db.consents,
      note: 'Static demo: sample data from this phone.',
    };
  },
  async deleteAccount() {
    await load();
    await wait(700);
    if (db.account) delete db.accounts[db.account.email];
    Object.assign(db, { userId: 'guest-local', profile: blankProfile(), account: null, consents: [] });
    await save();
  },
  async consent() {
    await load();
    await wait(150);
    return consentView();
  },
  async setConsent(purpose, granted, policyVersion) {
    await load();
    await wait(250);
    if (!PURPOSES.includes(purpose)) fail(400, 'invalid_input', 'Unknown purpose');
    if (policyVersion !== POLICY_VERSION) fail(409, 'policy_outdated', 'The privacy policy has changed. Please review the new version.');
    if (purpose === 'privacy' && !granted) fail(400, 'withdraw_by_deleting', 'To withdraw this consent, delete your account in Settings → Your data.');
    db.consents.push({ purpose, granted, policyVersion, at: now() });
    syncAccount();
    await save();
    return consentView();
  },
  async consentHistory() {
    await load();
    await wait(150);
    return { history: [...db.consents].reverse() };
  },
};

/** Static mode only: wipes the sample data (Settings → "Reset demo data"). */
export async function resetStaticData() {
  db = fresh();
  await save();
}
