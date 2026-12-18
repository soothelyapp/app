import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError } from './apiError';
import { AGES, GENDERS, GOALS, HELPS } from './options';
import { AFFIRMATIONS, HELPLINES, THOUGHTS } from './content';
import { STATE_HELPLINES } from './states';
import { READS } from './reads';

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
const PURPOSES = ['privacy', 'analytics', 'marketing_email', 'research'];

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
  saved: [], // [{ id, savedAt }], newest first
  activity: [], // events as sent by logActivity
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

/* ---------- Sync helpers (same rules as backend/src/routes/sync.ts) ---------- */

const DAY_MS = 24 * 60 * 60 * 1000;
const ITEM_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS = new Set(['checkin', 'session', 'walk', 'read']);
const MOOD_SCORE = { struggling: 1, calmer: 2, better: 3 };
const localTz = () => -new Date().getTimezoneOffset();
const localDay = (d, tz) => new Date(d.getTime() + tz * 60000).toISOString().slice(0, 10);
const history = () => {
  db.saved ??= [];
  db.activity ??= [];
};

// Port of backend/src/lib/journey.ts, so My Journey looks the same in static mode.
function journeyOf(events, tz) {
  const rows = events.map((e) => ({ ...e, at: new Date(e.occurredAt) }));
  const days = new Set(rows.map((r) => localDay(r.at, tz)));
  const today = localDay(new Date(), tz);
  const dayBefore = (day) => new Date(Date.parse(`${day}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
  let cursor = days.has(today) ? today : dayBefore(today);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = dayBefore(cursor);
  }
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date(Date.parse(`${today}T00:00:00Z`) - i * DAY_MS).toISOString().slice(0, 10);
    const onDay = rows.filter((r) => localDay(r.at, tz) === date);
    const scores = onDay.filter((r) => r.kind === 'checkin').map((r) => MOOD_SCORE[r.data?.result] ?? 0).filter(Boolean);
    week.push({
      date,
      minutes: onDay.reduce((n, r) => n + (r.minutes || 0), 0),
      checkins: scores.length,
      mood: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
    });
  }
  const monthAgo = Date.now() - 30 * DAY_MS;
  const moodsLast30Days = { better: 0, calmer: 0, struggling: 0 };
  for (const r of rows) if (r.kind === 'checkin' && r.at.getTime() >= monthAgo && r.data?.result in moodsLast30Days) moodsLast30Days[r.data.result]++;
  return {
    calmMinutes: rows.reduce((n, r) => n + (r.minutes || 0), 0),
    resets: rows.filter((r) => r.kind === 'session').length,
    walks: rows.filter((r) => r.kind === 'walk').length,
    checkins: rows.filter((r) => r.kind === 'checkin').length,
    streak,
    week,
    moodsLast30Days,
  };
}

export const mockApi = {
  async config() {
    let helplines = HELPLINES.map((h) => ({ display: null, ...h }));
    let stateHelplines = STATE_HELPLINES;
    const url = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
    if (url) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      try {
        const res = await fetch(`${url}/v1/config`, { signal: ctrl.signal });
        if (res.status === 200) {
          const data = await res.json();
          if (Array.isArray(data?.helplines) && data.helplines.length >= 1) {
            helplines = data.helplines;
            stateHelplines = Array.isArray(data.stateHelplines) ? data.stateHelplines : STATE_HELPLINES;
          }
        }
      } catch {
        // Offline or timed out: use bundled fallback.
      } finally {
        clearTimeout(timer);
      }
    } else {
      await wait(150);
    }
    // Same shape as GET /v1/config: options as { key, label }, plus the active helplines.
    const opts = (list) => list.map((t) => ({ key: t[0], label: t[t.length - 1] }));
    return {
      options: { genders: opts(GENDERS), ageRanges: opts(AGES), goals: opts(GOALS), helps: opts(HELPS) },
      helplines,
      stateHelplines,
      policyVersion: POLICY_VERSION,
      minimumAge: 18,
      appStatus: { maintenance: false, until: null, minAppVersion: '1.0.0' },
    };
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
      favourites: db.saved ?? [],
      history: db.activity ?? [],
      consents: db.consents,
      note: 'Static demo: sample data from this phone.',
    };
  },
  async deleteAccount() {
    await load();
    await wait(700);
    if (db.account) delete db.accounts[db.account.email];
    Object.assign(db, { userId: 'guest-local', profile: blankProfile(), account: null, consents: [], saved: [], activity: [] });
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

  /* ---------- Session, content, sync ---------- */

  async refresh() {
    await wait(100);
    return { token: 'static-token' };
  },
  async bootstrap(tz = localTz()) {
    await load();
    history();
    await wait(150);
    return {
      user: { id: db.userId, kind: db.account ? 'member' : 'guest' },
      account: db.account,
      profile: db.profile,
      consent: consentView(),
      saved: { items: db.saved },
      journey: journeyOf(db.activity, tz),
    };
  },
  async content() {
    await wait(150);
    return {
      version: 'bundled',
      reads: READS.map(({ mins, ...r }) => ({ ...r, minutes: mins })),
      thoughts: THOUGHTS.map((text, i) => ({ id: `thought-${i}`, text })),
      affirmations: AFFIRMATIONS.map((text, i) => ({ id: `aff-${i}`, text })),
    };
  },
  async saved() {
    await load();
    history();
    return { items: db.saved };
  },
  async updateSaved({ add = [], remove = [] } = {}) {
    await load();
    history();
    if (!add.length && !remove.length) fail(400, 'invalid_input', 'Nothing to change');
    if ([...add, ...remove].some((id) => !ITEM_ID.test(id))) fail(400, 'invalid_input', 'Invalid item id');
    const adding = [...new Set(add)].filter((id) => !remove.includes(id) && !db.saved.some((s) => s.id === id));
    const next = [...adding.map((id) => ({ id, savedAt: now() })), ...db.saved.filter((s) => !remove.includes(s.id))];
    if (next.length > 500) fail(400, 'too_many_saved', 'You can save up to 500 items.');
    db.saved = next;
    await save();
    return { items: db.saved };
  },
  async logActivity(events) {
    await load();
    history();
    if (!Array.isArray(events) || events.length < 1 || events.length > 100) fail(400, 'invalid_input', 'Send 1 to 100 events.');
    for (const e of events) {
      if (!UUID.test(e?.id ?? '') || !KINDS.has(e?.kind) || Number.isNaN(Date.parse(e?.occurredAt))) fail(400, 'invalid_input', 'Invalid event');
    }
    const known = new Set(db.activity.map((e) => e.id));
    const fresh = events.filter((e) => !known.has(e.id)).map((e) => ({ minutes: 0, data: {}, ...e }));
    db.activity = [...db.activity, ...fresh];
    await save();
    return { stored: fresh.length, synced: events.map((e) => e.id) };
  },
  async activity({ before, limit = 100 } = {}) {
    await load();
    history();
    const sorted = [...db.activity]
      .filter((e) => !before || e.occurredAt < before)
      .sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1));
    const page = sorted.slice(0, limit);
    return { events: page, next: sorted.length > limit ? page[page.length - 1].occurredAt : null };
  },
  async journey(tz = localTz()) {
    await load();
    history();
    await wait(150);
    return journeyOf(db.activity, tz);
  },
};

/** Static mode only: wipes the sample data (Settings → "Reset demo data"). */
export async function resetStaticData() {
  db = fresh();
  await save();
}
