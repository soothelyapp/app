import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Constants from 'expo-constants';
import { api, cache } from './api';
import { HELPLINES } from './content';
import { useTheme } from './theme';
import { posthog } from './config/posthog';

/*
  App state. The profile (onboarding answers and settings) lives on the server
  (or in static mode, in the sample data on the phone; see src/mockApi.js):
  - on launch it shows the saved copy at once, then refreshes from GET /v1/me
  - every change is saved on the phone and sent to PATCH /v1/me/profile (batched)
  - if the phone is offline, changes wait and are sent on the next launch
  Saved items, sessions, reads and walks are still phone-only for now.
*/

const Ctx = createContext(null);

const DEFAULTS = {
  name: '',
  gender: null,
  ageRange: null,
  goal: null,
  tone: 'gentle',
  voice: 'female',
  palette: 'lavender',
  themeMode: 'light',
  helps: ['breathing', 'affirmations'],
  experienceMode: 'audio',
  music: true,
  reminders: false,
  adultConfirmed: false,
  onboardingCompleted: false,
};
// Fields the app sends as profile answers (status flags are not answers).
const FIELDS = Object.keys(DEFAULTS).filter((k) => k !== 'onboardingCompleted' && k !== 'adultConfirmed');
// F39: reminder times the person picked ("HH:MM", local time). Phone-only.
const DEFAULT_TIMES = ['09:00', '20:30'];

// Planned status pages: maintenance (server switch) and update required (minimum app version).
const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
const older = (a, b) => {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  return false;
};
const clock = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};
const statusFrom = (cfg) => {
  const st = cfg?.appStatus;
  if (st?.minAppVersion && older(APP_VERSION, st.minAppVersion)) return { kind: 'update' };
  if (st?.maintenance) return { kind: 'maintenance', until: clock(st.until) };
  return null;
};

// Server nulls mean "not answered": keep the app default instead.
const fromServer = (p) => {
  const out = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (p?.[k] !== null && p?.[k] !== undefined) out[k] = p[k];
  return out;
};
const answers = (p) => Object.fromEntries(FIELDS.map((k) => [k, k === 'name' ? p.name.trim() || null : p[k]]));

// The API's user id is the account's stable identifier. Keep contact information on
// the person record rather than attaching it to individual events.
const identifyAccount = (user, account) => {
  const distinctId = typeof user?.id === 'string' ? user.id.trim() : '';
  if (!distinctId || !account) return null;

  const email = typeof account.email === 'string' ? account.email.trim() : '';
  posthog?.identify(distinctId, email ? { $set: { email } } : undefined);
  return distinctId;
};

export function StoreProvider({ children }) {
  const theme = useTheme();
  const [profile, setProfile] = useState(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(null);
  const [helplines, setHelplines] = useState(HELPLINES);
  const [account, setAccountState] = useState(null);
  const [ageBlocked, setAgeBlockedState] = useState(false);
  const [reminderTimes, setReminderTimesState] = useState(DEFAULT_TIMES);
  const [appStatus, setAppStatus] = useState(null); // { kind, until } or null
  const profileRef = useRef(DEFAULTS);
  const pending = useRef({});
  const timer = useRef(null);

  // Phone-only state (not synced yet).
  const [saved, setSaved] = useState(['box', 'aff-1', 'anxious']);
  const [sessions, setSessions] = useState(0);
  const [read, setRead] = useState([]);
  const [walks, setWalks] = useState([]);

  const apply = useCallback((next) => {
    profileRef.current = next;
    setProfile(next);
    cache.set('profile', next);
    if (next.palette !== theme.palette) theme.setPalette(next.palette);
    if (next.themeMode !== theme.mode) theme.setMode(next.themeMode);
  }, [theme]);

  const flush = useCallback(async () => {
    const fields = pending.current;
    if (!Object.keys(fields).length) return;
    pending.current = {};
    try {
      await api.updateProfile(fields);
      setOnline(true);
      cache.set('pending', null);
    } catch (e) {
      // Keep unsent changes for the next try; drop them only if the server says they are invalid.
      if (e.status !== 400) pending.current = { ...fields, ...pending.current };
      cache.set('pending', pending.current);
      setOnline(e.status === 0 ? false : true);
    }
  }, []);

  const update = useCallback((key, value) => {
    const next = { ...profileRef.current, [key]: value };
    apply(next);
    pending.current = { ...pending.current, [key]: key === 'name' ? value.trim() || null : value };
    cache.set('pending', pending.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 600);
  }, [apply, flush]);

  const setAccount = useCallback((a) => {
    setAccountState(a ?? null);
    cache.set('account', a ?? null);
  }, []);

  // F4: an under-18 answer blocks the app on this phone (kept across launches).
  const setAgeBlocked = useCallback((v) => {
    setAgeBlockedState(v);
    cache.set('ageBlocked', v);
  }, []);

  // F4: "I am 18 or over". Sent with onboarding (confirmAdult), or straight away once onboarded.
  const confirmAdult = useCallback(() => {
    setAgeBlocked(false);
    const next = { ...profileRef.current, adultConfirmed: true };
    apply(next);
    if (next.onboardingCompleted) {
      pending.current = { ...pending.current, confirmAdult: true };
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 600);
    }
  }, [apply, flush, setAgeBlocked]);

  const setReminderTimes = useCallback((times) => {
    const sorted = [...new Set(times)].sort();
    setReminderTimesState(sorted);
    cache.set('reminderTimes', sorted);
  }, []);

  // After any sign-in: the server has merged this phone's guest data into the account.
  const applySession = useCallback((data) => {
    setAccount(data.account);
    cache.set('userId', identifyAccount(data.user, data.account));
    pending.current = {};
    cache.set('pending', null);
    apply({ ...fromServer(data.profile), adultConfirmed: data.profile?.adultConfirmed || profileRef.current.adultConfirmed });
    setOnline(true);
    return data;
  }, [apply, setAccount]);

  // Signing out or deleting leaves a fresh guest, so the welcome flow (with the 18+ gate) starts again.
  const resetToGuest = useCallback(() => {
    posthog?.reset();
    setAccount(null);
    cache.set('userId', null);
    pending.current = {};
    cache.set('pending', null);
    cache.set('onboardingPending', null);
    apply({ ...DEFAULTS });
  }, [apply, setAccount]);

  // "Try again" on a status page: asks the server again.
  const checkStatus = useCallback(async () => {
    try {
      const st = statusFrom(await api.config());
      setAppStatus(st);
      if (!st) {
        await api.me();
        setOnline(true);
      }
    } catch (e) {
      if (e?.code === 'maintenance') setAppStatus({ kind: 'maintenance', until: clock(e.details?.until) });
      else if (e?.code === 'offline') setOnline(false);
    }
  }, []);

  const authenticate = useCallback(async (request, authenticationMethod) => {
    const session = applySession(await request());
    posthog?.capture('account_authenticated', { authentication_method: authenticationMethod });
    return session;
  }, [applySession]);

  const auth = useMemo(() => ({
    signUp: async (input) => authenticate(() => api.signUp(input), 'email_signup'),
    logIn: async (input) => authenticate(() => api.logIn(input), 'password'),
    logInWithCode: async (input) => authenticate(() => api.logInWithCode(input), 'email_code'),
    logInWithGoogle: async (input) => authenticate(() => api.logInWithGoogle(input), 'google'),
    resetPassword: async (input) => authenticate(() => api.resetPassword(input), 'password_recovery'),
    changePassword: async (input) => authenticate(() => api.changePassword(input), 'password_change'),
    verifyEmail: async (code) => {
      const { account: a } = await api.verifyEmail(code);
      setAccount(a);
      posthog?.capture('account_email_verified');
      return a;
    },
    signOut: async () => {
      await api.logOut();
      posthog?.capture('account_signed_out');
      resetToGuest();
    },
    deleteAccount: async () => {
      await api.deleteAccount();
      resetToGuest();
    },
  }), [authenticate, resetToGuest, setAccount]);

  // Launch: saved copy first, then the server.
  useEffect(() => {
    let alive = true;
    (async () => {
      const [cachedProfile, cachedPending, cachedConfig, cachedOnboarding, cachedAccount, cachedUserId, cachedBlocked, cachedTimes] = await Promise.all([
        cache.get('profile'), cache.get('pending'), cache.get('config'), cache.get('onboardingPending'),
        cache.get('account'), cache.get('userId'), cache.get('ageBlocked'), cache.get('reminderTimes'),
      ]);
      if (!alive) return;
      if (cachedAccount) {
        setAccountState(cachedAccount);
        identifyAccount({ id: cachedUserId }, cachedAccount);
      }
      if (cachedBlocked) setAgeBlockedState(true);
      if (Array.isArray(cachedTimes)) setReminderTimesState(cachedTimes);
      if (cachedProfile) apply({ ...DEFAULTS, ...cachedProfile });
      if (cachedConfig?.helplines?.length) setHelplines(cachedConfig.helplines);
      if (cachedPending) pending.current = cachedPending;
      if (cachedProfile) setReady(true);

      try {
        if (cachedOnboarding) {
          await api.completeOnboarding(cachedOnboarding);
          cache.set('onboardingPending', null);
        }
        await flush();
        const { profile: p, account: a, user } = await api.me();
        if (!alive) return;
        setAccount(a);
        const identifiedUserId = identifyAccount(user, a);
        cache.set('userId', identifiedUserId);
        if (!identifiedUserId) posthog?.reset();
        // Changes still waiting to be sent win over the server copy.
        const { confirmAdult: _c, ...waiting } = pending.current;
        apply({ ...fromServer(p), ...waiting, adultConfirmed: !!p?.adultConfirmed || profileRef.current.adultConfirmed });
        setOnline(true);
      } catch (e) {
        if (!alive) return;
        if (e?.code === 'maintenance') setAppStatus({ kind: 'maintenance', until: clock(e.details?.until) });
        else setOnline(false);
      } finally {
        if (alive) setReady(true);
      }

      api.config().then((cfg) => {
        if (!alive) return;
        const st = statusFrom(cfg);
        if (st) setAppStatus(st);
        if (!cfg?.helplines?.length) return;
        setHelplines(cfg.helplines);
        cache.set('config', cfg);
      }).catch(() => {});
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Look and Light/Dark are changed through the theme; mirror them into the profile.
  useEffect(() => {
    if (!ready) return;
    if (theme.palette !== profileRef.current.palette) update('palette', theme.palette);
    if (theme.mode !== profileRef.current.themeMode) update('themeMode', theme.mode);
  }, [ready, theme.palette, theme.mode, update]);

  const completeOnboarding = useCallback(async () => {
    const body = { ...answers(profileRef.current), ...(profileRef.current.adultConfirmed ? { confirmAdult: true } : {}) };
    apply({ ...profileRef.current, onboardingCompleted: true });
    pending.current = {};
    cache.set('pending', null);
    try {
      const { profile: p } = await api.completeOnboarding(body);
      apply({ ...fromServer(p), adultConfirmed: true });
      setOnline(true);
    } catch (e) {
      if (e.status !== 400) cache.set('onboardingPending', body);
      setOnline(e.status === 0 ? false : true);
    }
  }, [apply]);

  const value = useMemo(() => {
    const p = profile;
    return {
      ready, online, helplines,
      // Account (F8–F11). null = guest.
      account, isMember: !!account, ...auth,
      // F4 18+ gate.
      adultConfirmed: p.adultConfirmed, confirmAdult, ageBlocked, setAgeBlocked,
      // Planned status pages (maintenance, update, offline).
      appStatus, setAppStatus, checkStatus, dismissStatus: () => setAppStatus(null),
      // F39 reminder times (phone-only).
      reminderTimes, setReminderTimes,
      // Profile, synced with the server.
      name: p.name, setName: (v) => update('name', v),
      gender: p.gender, setGender: (v) => update('gender', v),
      age: p.ageRange, setAge: (v) => update('ageRange', v),
      goal: p.goal, setGoal: (v) => update('goal', v),
      tone: p.tone, setTone: (v) => update('tone', v),
      voice: p.voice, setVoice: (v) => update('voice', v),
      helps: p.helps, setHelps: (v) => update('helps', typeof v === 'function' ? v(profileRef.current.helps) : v),
      mode: p.experienceMode, setMode: (v) => update('experienceMode', v),
      music: p.music, setMusic: (v) => update('music', v),
      reminders: p.reminders, setReminders: (v) => update('reminders', v),
      onboardingCompleted: p.onboardingCompleted,
      completeOnboarding,
      displayName: p.name.trim() || 'friend',
      // Phone-only.
      sessions,
      completeSession: () => setSessions((n) => n + 1),
      saved,
      isSaved: (id) => saved.includes(id),
      toggleSaved: (id) => setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
      isRead: (id) => read.includes(id),
      markRead: (id) => setRead((r) => (r.includes(id) ? r : [...r, id])),
      walks,
      addWalk: (w) => setWalks((x) => [w, ...x]),
    };
  }, [profile, ready, online, helplines, account, auth, confirmAdult, ageBlocked, setAgeBlocked, reminderTimes, setReminderTimes, appStatus, checkStatus, update, completeOnboarding, sessions, saved, read, walks]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
