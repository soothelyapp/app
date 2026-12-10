import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { events, FELT_FROM_RESULT, queueEvents, uuid } from './live';

// Tides: the log of finished resets and how the water felt after, for My Journey (F37).
// The phone keeps its own copy so the screen opens instantly and works offline; each reset
// is also sent to the server as a session event (and the check-in as a checkin event, see
// Complete in Comfort.js). After sign-in, importActivity rebuilds the log from the server.
// Each entry: { id, at: ISO time, minutes, felt: 'still' | 'settling' | 'rough' | null, practice, ref }.
// felt keeps the three answers the app already had: Better / A little calmer / Still struggling.
const KEY = 'soothely.tides.v1';
const KEEP = 400;
let cache = null;
const subs = new Set();

async function load() {
  if (cache) return cache;
  try {
    cache = JSON.parse((await AsyncStorage.getItem(KEY)) || '[]');
  } catch {
    cache = [];
  }
  return cache;
}
async function save(list) {
  cache = list.slice(-KEEP);
  subs.forEach((f) => f(cache));
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // phone storage full or unavailable: the log is a nice-to-have
  }
}

// A finished reset or practice. practice is one of the server's names (comfort, breathe,
// morning, evening, tiny_reset, grounding); ref is the feeling or breath key, if any.
// Returns the entry's time so the check-in can attach to it.
export async function logReset(minutes = 10, { practice = 'comfort', ref } = {}) {
  const at = new Date().toISOString();
  const id = uuid();
  await save([...(await load()), { id, at, minutes, felt: null, practice, ref }]);
  queueEvents([events.session({ id, occurredAt: at, minutes, practice, ref })]);
  return at;
}
export async function setFelt(at, felt) {
  const list = await load();
  await save(list.map((e) => (e.at === at ? { ...e, felt } : e)));
}

/** After sign-in or on launch: the server's history becomes the log. Each check-in is
    attached to the latest session before it. Local entries the server doesn't have yet
    (still in the send queue, or from before syncing existed) are kept, unless the log
    belonged to someone else (owner = the signed-in user id): then it is replaced.
    Returns { switched } so the caller can replace its own per-person lists too. */
const OWNER = 'soothely.tides.owner';
export async function importActivity(serverEvents = [], { owner } = {}) {
  let switched = false;
  if (owner) {
    const before = await AsyncStorage.getItem(OWNER).catch(() => null);
    switched = !!before && before !== owner;
    if (switched) cache = [];
    if (before !== owner) AsyncStorage.setItem(OWNER, owner).catch(() => {});
  }
  const sorted = [...serverEvents].sort((a, b) => (a.occurredAt < b.occurredAt ? -1 : 1));
  const fromServer = [];
  for (const e of sorted) {
    if (e.kind === 'session') {
      fromServer.push({ id: e.id, at: e.occurredAt, minutes: e.minutes || 0, felt: null, practice: e.data?.practice, ref: e.data?.ref });
    } else if (e.kind === 'checkin' && fromServer.length) {
      fromServer[fromServer.length - 1].felt = FELT_FROM_RESULT[e.data?.result] ?? null;
    }
  }
  const known = new Set(fromServer.map((e) => e.id));
  const local = (await load()).filter((e) => !e.id || !known.has(e.id));
  // A local entry with a felt answer wins over the server copy of the same reset.
  const merged = [...fromServer.map((e) => {
    const mine = cache?.find((x) => x.id === e.id);
    return mine?.felt ? { ...e, felt: mine.felt } : e;
  }), ...local].sort((a, b) => (a.at < b.at ? -1 : 1));
  await save(merged);
  return { switched };
}

/** Signing out or deleting the account: the next guest starts with an empty log. */
export async function clearTides() {
  await save([]);
}

export function useTides() {
  const [list, setList] = useState(cache || []);
  useEffect(() => {
    let live = true;
    load().then((l) => live && setList(l));
    subs.add(setList);
    return () => {
      live = false;
      subs.delete(setList);
    };
  }, []);
  return list;
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const CALM = { still: 1.5, settling: 6, rough: 24 };

// Streak counts days in a row up to today or yesterday. It only counts up; a missed day
// simply starts a new count and is never shown as lost.
export function tideStats(list, now = new Date()) {
  const days = new Set(list.map((e) => dayKey(new Date(e.at))));
  let streak = 0;
  const d = new Date(now);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  const minutes = list.reduce((n, e) => n + (e.minutes || 0), 0);
  // The last seven days, oldest first. amp = how rough the water was (lower is calmer).
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(now);
    day.setDate(day.getDate() - i);
    const k = dayKey(day);
    const mine = list.filter((e) => dayKey(new Date(e.at)) === k);
    const felt = mine.map((e) => e.felt).filter(Boolean);
    const last = felt[felt.length - 1] || null;
    week.push({
      label: i === 0 ? 'Today' : day.toLocaleDateString('en-GB', { weekday: 'short' }),
      today: i === 0,
      amp: mine.length ? (last ? CALM[last] : 12) : null,
      felt: last ? { still: 'still', settling: 'settling', rough: 'rough' }[last] : mine.length ? 'done' : '',
    });
  }
  return { streak, minutes, resets: list.length, week };
}
