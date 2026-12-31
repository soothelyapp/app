import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { FEATURES } from './features';
import { api, cache } from './api';
import { HELPLINES } from './content';
import { STATE_HELPLINES } from './states';
import { clearActivityQueue, events, flushActivity, loadContent, queueEvents, setLiveOptions } from './live';
import { clearTides, importActivity } from './tides';
import { clearEvening } from './evening';
import { useTheme } from './theme';
import { restoreAnalyticsConsent, setAnalyticsConsent, track } from './analytics';
import { signOutGoogle } from './google';

/*
  App state. Everything lives on the server (or in static mode, in the sample data on the
  phone; see src/mockApi.js), with a saved copy on the phone so the app opens instantly:
  - on launch it shows the saved copy at once, then refreshes from GET /v1/me/bootstrap
  - profile changes are sent to PATCH /v1/me/profile (batched)
  - favourites go to POST /v1/me/saved; finished resets, check-ins, reads and walks go to
    POST /v1/me/activity (through the queue in live.js)
  - if the phone is offline, changes wait and are sent on the next launch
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
// Fields the app sends as profile answers (status flags are not answers; v1.1 uses 'night', which the server rejects for palette).
const FIELDS = Object.keys(DEFAULTS).filter((k) => k !== 'onboardingCompleted' && k !== 'adultConfirmed' && k !== 'palette');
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

export function StoreProvider({ children }) {
  const theme = useTheme();
  const [profile, setProfile] = useState(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(null);
  const [helplines, setHelplines] = useState(HELPLINES);
  const [stateHelplines, setStateHelplines] = useState(STATE_HELPLINES);
  const [homeState, setHomeStateState] = useState(null);
  const [account, setAccountState] = useState(null);
  const [ageBlocked, setAgeBlockedState] = useState(false);
  const [signedOut, setSignedOutState] = useState(false);
  const [reminderTimes, setReminderTimesState] = useState(DEFAULT_TIMES);
  const [appStatus, setAppStatusRaw] = useState(null); // { kind, until } or null
  // A rooted or jailbroken phone keeps its notice: no other status or "dismiss" replaces it.
  const rooted = useRef(false);
  const setAppStatus = useCallback((st) => {
    if (!rooted.current) setAppStatusRaw(st);
  }, []);
  const profileRef = useRef(DEFAULTS);
  const pending = useRef({});
  const timer = useRef(null);

  // Favourites (synced), reads finished (synced as read events), walks this session.
  const [saved, setSavedState] = useState([]);
  const savedRef = useRef([]);
  const savedPending = useRef({ add: [], remove: [] });
  const [sessions, setSessions] = useState(0);
  const [read, setReadState] = useState([]);
  const [walks, setWalks] = useState([]);

  const setSaved = useCallback((ids) => {
    savedRef.current = ids;
    setSavedState(ids);
    cache.set('saved', ids);
  }, []);
  const readRef = useRef([]);
  const setRead = useCallback((ids) => {
    readRef.current = ids;
    setReadState(ids);
    cache.set('read', ids);
  }, []);

  // Sends waiting favourite changes; offline changes wait for the next try.
  const flushSaved = useCallback(async () => {
    const { add, remove } = savedPending.current;
    if (!add.length && !remove.length) return;
    savedPending.current = { add: [], remove: [] };
    cache.set('savedPending', null);
    try {
      const { items } = await api.updateSaved({ add, remove });
      // The server copy wins, except for changes made while this request was out.
      const p = savedPending.current;
      setSaved([...new Set([...p.add, ...items.map((x) => x.id)])].filter((id) => !p.remove.includes(id)));
    } catch (e) {
      if (e?.status === 400) {
        // Rejected (e.g. the item was removed): show the server's list instead of the guess.
        try {
          const { items } = await api.saved();
          const p = savedPending.current;
          setSaved([...new Set([...p.add, ...items.map((x) => x.id)])].filter((id) => !p.remove.includes(id)));
        } catch {
          // offline: the next pull corrects it
        }
        return;
      }
      const p = savedPending.current;
      savedPending.current = {
        add: [...new Set([...add.filter((id) => !p.remove.includes(id)), ...p.add])],
        remove: [...new Set([...remove.filter((id) => !p.add.includes(id)), ...p.remove])],
      };
      cache.set('savedPending', savedPending.current);
    }
  }, [setSaved]);

  const toggleSaved = useCallback((id) => {
    const on = savedRef.current.includes(id);
    setSaved(on ? savedRef.current.filter((x) => x !== id) : [id, ...savedRef.current]);
    const p = savedPending.current;
    savedPending.current = on
      ? { add: p.add.filter((x) => x !== id), remove: [...new Set([...p.remove, id])] }
      : { add: [...new Set([...p.add, id])], remove: p.remove.filter((x) => x !== id) };
    cache.set('savedPending', savedPending.current);
    flushSaved();
  }, [flushSaved, setSaved]);

  // Pulls favourites and history from the server (launch and after any sign-in).
  // userId: whose history this is (from the session or bootstrap), so another person's
  // log on this phone is replaced rather than merged.
  const pullHistory = useCallback(async (savedItems, userId) => {
    try {
      // Send anything waiting first, so the server's history includes it.
      await flushActivity();
      await flushSaved();
      const items = savedItems ?? (await api.saved()).items;
      const p = savedPending.current;
      setSaved([...new Set([...p.add, ...items.map((x) => x.id)])].filter((id) => !p.remove.includes(id)));
      const evs = [];
      let before;
      // Up to 400 events: enough for My Journey's streak and the week.
      for (let n = 0; n < 4; n++) {
        const page = await api.activity({ before, limit: 100 });
        evs.push(...page.events);
        if (!page.next) break;
        before = page.next;
      }
      const { switched } = await importActivity(evs, { owner: userId });
      if (switched) clearEvening();
      // Only the last 400 events come back, so older reads are kept unless the person changed.
      const fromServer = evs.filter((e) => e.kind === 'read').map((e) => e.data?.readId).filter(Boolean);
      setRead([...new Set([...(switched ? [] : readRef.current), ...fromServer])]);
    } catch {
      // offline: keep the phone's copy
    }
  }, [flushSaved, setRead, setSaved]);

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

  // Signed out on this phone: open on the login screen, not the welcome pages (kept across launches).
  const setSignedOut = useCallback((v) => {
    setSignedOutState(v);
    cache.set('signedOut', v);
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

  const setHomeState = useCallback((code) => {
    const next = code || null;
    setHomeStateState(next);
    cache.set('homeState', next);
  }, []);

  // After any sign-in: the server has merged this phone's guest data into the account.
  const applySession = useCallback((data) => {
    setAccount(data.account);
    setSignedOut(false);
    pending.current = {};
    cache.set('pending', null);
    apply({ ...fromServer(data.profile), adultConfirmed: data.profile?.adultConfirmed || profileRef.current.adultConfirmed });
    setOnline(true);
    // The account may hold favourites and history from another phone: fetch them.
    pullHistory(undefined, data.user?.id);
    return data;
  }, [apply, pullHistory, setAccount, setSignedOut]);

  // Signing out or deleting leaves a fresh guest: signing out opens the login screen, deleting the welcome
  // pages. New accounts and guests still pass the 18+ gate.
  const resetToGuest = useCallback(() => {
    setAccount(null);
    pending.current = {};
    cache.set('pending', null);
    cache.set('onboardingPending', null);
    apply({ ...DEFAULTS });
    // The account's favourites and history stay on the server, not on this phone. History
    // still waiting to be sent (signed out while offline) must not go to the next guest.
    clearActivityQueue();
    savedPending.current = { add: [], remove: [] };
    cache.set('savedPending', null);
    setSaved([]);
    setRead([]);
    setWalks([]);
    setHomeState(null);
    clearTides();
    clearEvening();
  }, [apply, setAccount, setHomeState, setRead, setSaved]);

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
  }, [setAppStatus]);

  const auth = useMemo(() => ({
    signUp: async (input) => {
      const r = await applySession(await api.signUp(input));
      track('account_created');
      return r;
    },
    logIn: async (input) => applySession(await api.logIn(input)),
    logInWithCode: async (input, beforeApply) => {
      const data = await api.logInWithCode(input);
      if (beforeApply) {
        try {
          await beforeApply(data);
        } catch {
          // Still apply the session if the callback throws.
        }
      }
      return applySession(data);
    },
    logInWithGoogle: async (input) => applySession(await api.logInWithGoogle(input)),
    resetPassword: async (input) => applySession(await api.resetPassword(input)),
    changePassword: async (input) => applySession(await api.changePassword(input)),
    verifyEmail: async (code, beforeApply) => {
      const { account: a } = await api.verifyEmail(code);
      if (beforeApply) {
        try {
          await beforeApply(a);
        } catch {
          // Still save the verified account if the callback throws.
        }
      }
      setAccount(a);
      return a;
    },
    signOut: async () => {
      // Send what is waiting to the account before the phone becomes a guest again.
      await Promise.allSettled([flushActivity(), flushSaved()]);
      await api.logOut();
      await signOutGoogle();
      setSignedOut(true);
      resetToGuest();
    },
    deleteAccount: async () => {
      await api.deleteAccount();
      await signOutGoogle();
      await clearActivityQueue();
      resetToGuest();
    },
  }), [applySession, flushSaved, resetToGuest, setAccount, setSignedOut]);

  // Launch: saved copy first, then the server.
  useEffect(() => {
    let alive = true;
    // Rooted / jailbroken check (FEATURES.blockRooted): release builds on phones only.
    if (FEATURES.blockRooted && !__DEV__ && Platform.OS !== 'web') {
      Device.isRootedExperimentalAsync()
        .then((yes) => {
          if (!yes || !alive) return;
          rooted.current = true;
          setAppStatusRaw({ kind: 'rooted' });
        })
        .catch(() => {}); // can't tell (no read access): let the app run
    }
    (async () => {
      const [cachedProfile, cachedPending, cachedConfig, cachedOnboarding, cachedAccount, cachedBlocked, cachedTimes, cachedSaved, cachedSavedPending, cachedRead, cachedHomeState, cachedSignedOut] = await Promise.all([
        cache.get('profile'), cache.get('pending'), cache.get('config'), cache.get('onboardingPending'),
        cache.get('account'), cache.get('ageBlocked'), cache.get('reminderTimes'),
        cache.get('saved'), cache.get('savedPending'), cache.get('read'), cache.get('homeState'), cache.get('signedOut'),
      ]);
      if (!alive) return;
      if (cachedAccount) setAccountState(cachedAccount);
      if (cachedBlocked) setAgeBlockedState(true);
      if (cachedSignedOut) setSignedOutState(true);
      if (Array.isArray(cachedTimes)) setReminderTimesState(cachedTimes);
      if (typeof cachedHomeState === 'string' && cachedHomeState) setHomeStateState(cachedHomeState);
      if (cachedProfile) apply({ ...DEFAULTS, ...cachedProfile });
      if (cachedConfig?.helplines?.length) setHelplines(cachedConfig.helplines);
      if (Array.isArray(cachedConfig?.stateHelplines)) setStateHelplines(cachedConfig.stateHelplines);
      if (cachedConfig?.options) setLiveOptions(cachedConfig.options);
      // Drop "palette" saved by older builds: v1.1 uses 'night', which the server rejects.
      if (cachedPending) {
        const cleanPending = { ...cachedPending };
        delete cleanPending.palette;
        pending.current = cleanPending;
      }
      if (Array.isArray(cachedSaved)) setSaved(cachedSaved);
      if (cachedSavedPending) savedPending.current = cachedSavedPending;
      if (Array.isArray(cachedRead)) { readRef.current = cachedRead; setReadState(cachedRead); }
      if (cachedProfile) setReady(true);
      loadContent();
      restoreAnalyticsConsent(); // the last choice on this phone, until the server answers

      let savedItems;
      try {
        if (cachedOnboarding) {
          // Drop "palette" saved by older builds: v1.1 uses 'night', which the server rejects.
          const onboarding = { ...cachedOnboarding };
          delete onboarding.palette;
          try {
            await api.completeOnboarding(onboarding);
            cache.set('onboardingPending', null);
          } catch (e) {
            // An answer the server calls invalid will never succeed; clear it so flush and bootstrap still run.
            if (e?.status === 400) cache.set('onboardingPending', null);
            else throw e;
          }
        }
        await flush();
        // App start in one call: profile, account, favourites and consent.
        const { user: u, profile: p, account: a, saved: sv, consent: cons } = await api.bootstrap();
        if (!alive) return;
        // Analytics follows the server's record of the person's choice (FR-10).
        if (cons?.consents?.analytics) setAnalyticsConsent(cons.consents.analytics.granted);
        setAccount(a);
        savedItems = sv?.items;
        // Changes still waiting to be sent win over the server copy.
        const { confirmAdult: _c, ...waiting } = pending.current;
        apply({ ...fromServer(p), ...waiting, adultConfirmed: !!p?.adultConfirmed || profileRef.current.adultConfirmed });
        setOnline(true);
        pullHistory(savedItems, u?.id);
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
        if (cfg?.options) setLiveOptions(cfg.options);
        if (!cfg?.helplines?.length) return;
        setHelplines(cfg.helplines);
        if (Array.isArray(cfg.stateHelplines)) setStateHelplines(cfg.stateHelplines);
        cache.set('config', cfg);
      }).catch(() => {});
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Light/Dark is changed through the theme; mirror it into the profile (not palette: v1.1 uses 'night', which the server rejects).
  useEffect(() => {
    if (!ready) return;
    if (theme.mode !== profileRef.current.themeMode) update('themeMode', theme.mode);
  }, [ready, theme.mode, update]);

  const completeOnboarding = useCallback(async () => {
    const body = { ...answers(profileRef.current), ...(profileRef.current.adultConfirmed ? { confirmAdult: true } : {}) };
    apply({ ...profileRef.current, onboardingCompleted: true });
    setSignedOut(false);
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
  }, [apply, setSignedOut]);

  const localHelplines = useMemo(
    () => (homeState ? stateHelplines.filter((h) => h.state === homeState) : []),
    [homeState, stateHelplines],
  );

  const value = useMemo(() => {
    const p = profile;
    return {
      ready, online, helplines, stateHelplines, homeState, setHomeState, localHelplines,
      // Account (F8–F11). null = guest.
      account, isMember: !!account, signedOut, ...auth,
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
      // Resets finished this session (the full history is in tides.js).
      sessions,
      completeSession: () => setSessions((n) => n + 1),
      // Favourites (F29, F35), synced.
      saved,
      isSaved: (id) => saved.includes(id),
      toggleSaved,
      // Reads (F13): each finished read is a read event.
      isRead: (id) => read.includes(id),
      markRead: (id, mins = 3) => {
        // Counted once: finishing a read again doesn't add another read event.
        if (read.includes(id)) return;
        setRead([...read, id]);
        queueEvents([events.read({ minutes: mins, readId: id })]);
      },
      // Walks (F37): listed for this session, each one sent as a walk event.
      walks,
      addWalk: (w) => {
        setWalks((x) => [w, ...x]);
        queueEvents([events.walk({ minutes: (w.seconds ?? 0) / 60, steps: w.steps, goalMinutes: w.goal })]);
      },
    };
  }, [profile, ready, online, helplines, stateHelplines, homeState, setHomeState, localHelplines, account, signedOut, auth, confirmAdult, ageBlocked, setAgeBlocked, reminderTimes, setReminderTimes, appStatus, setAppStatus, checkStatus, update, completeOnboarding, sessions, saved, toggleSaved, read, setRead, walks]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
