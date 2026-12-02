import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Tides: a phone-only log of finished resets and how the water felt after, for the
// My Journey screen (F37). Nothing here is sent to the server; store.js and the API are
// unchanged. Each entry: { at: ISO time, minutes, felt: 'still' | 'settling' | 'rough' | null }.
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

// A finished reset or practice. Returns the entry's time so the check-in can attach to it.
export async function logReset(minutes = 10) {
  const at = new Date().toISOString();
  await save([...(await load()), { at, minutes, felt: null }]);
  return at;
}
export async function setFelt(at, felt) {
  const list = await load();
  await save(list.map((e) => (e.at === at ? { ...e, felt } : e)));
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
