import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { uuid } from './live';

// Evening Unwind answers (F26). Kept strictly on this phone: never sent to the server,
// analytics or Sentry, and never logged. Each entry: { id, at: ISO time, answers: [{ q, a }] },
// newest first, capped at the latest 365 entries.
const KEY = 'soothely.evening.v1';
const KEEP = 365;
let cache = null;
let queue = Promise.resolve();
const subs = new Set();

function serial(fn) {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

export async function loadEvenings() {
  if (cache) return cache;
  try {
    const parsed = JSON.parse((await AsyncStorage.getItem(KEY)) || '[]');
    // A save may have finished while this was reading; its newer list wins.
    cache ??= Array.isArray(parsed) ? parsed : [];
  } catch {
    cache ??= [];
  }
  return cache;
}

async function persist(list) {
  cache = list.slice(0, KEEP);
  subs.forEach((f) => f(cache));
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // phone storage full or unavailable
  }
}

export async function saveEvening(list = []) {
  const answers = list
    .map((x) => ({ q: String(x?.q ?? ''), a: String(x?.a ?? '').trim() }))
    .filter((x) => x.a.length > 0);
  if (!answers.length) return null;
  const entry = { id: uuid(), at: new Date().toISOString(), answers };
  await serial(async () => {
    const current = await loadEvenings();
    await persist([entry, ...current]);
  });
  return entry;
}

export async function deleteEvening(id) {
  await serial(async () => {
    const current = await loadEvenings();
    await persist(current.filter((e) => e.id !== id));
  });
}

export async function clearEvening() {
  await serial(async () => {
    await persist([]);
  });
}

export function useEvenings() {
  const [list, setList] = useState(cache || []);
  useEffect(() => {
    let live = true;
    loadEvenings().then((l) => live && setList(l));
    subs.add(setList);
    return () => {
      live = false;
      subs.delete(setList);
    };
  }, []);
  return list;
}
