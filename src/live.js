import { useEffect, useState } from 'react';
import { api, cache } from './api';
import { trackActivity } from './analytics';
import { AFFIRMATIONS, THOUGHTS } from './content';
import { READS } from './reads';
import { AGES, GENDERS, GOALS, HELPS } from './options';

/*
  The bridge between screens and the server's live data. Screens read from here, never from
  api.* or the bundled files directly. It works the same in static mode (mockApi answers)
  and when connected (Render answers):
  - content: managed reads, thoughts and affirmations (F43), and the list of published
    narration tracks (F20–F22; components/VoicePlayer.js plays them). Opens with the saved copy, then
    refreshes from GET /v1/content. The bundled files are the offline fallback only.
  - option labels: admins can rename onboarding choices; keys and icons stay bundled.
  - activity queue: history events for POST /v1/me/activity, kept on the phone until sent.
*/

/* ---------- Ids ---------- */

// v4 UUID for activity events. The server keeps the first copy of each id, so retries are safe.
export function uuid() {
  const b = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/* ---------- Content (F43) ---------- */

const BUNDLED = {
  version: 'bundled',
  reads: READS,
  thoughts: THOUGHTS.map((text, i) => ({ id: `thought-${i}`, text })),
  affirmations: AFFIRMATIONS.map((text, i) => ({ id: `aff-${i}`, text })),
  // Narration for the guided resets. None bundled: the app then plays its demo voice.
  audio: [],
};

// Server reads use `minutes`; screens use `mins`. Empty lists fall back to the bundled ones.
function normalize(c) {
  if (!c) return BUNDLED;
  const reads = (c.reads ?? []).map(({ minutes, mins, ...r }) => ({ ...r, mins: mins ?? minutes ?? 3 }));
  const list = (xs) => (xs ?? []).filter((x) => x?.id && x?.text);
  return {
    version: c.version ?? 'live',
    reads: reads.length ? reads : BUNDLED.reads,
    thoughts: list(c.thoughts).length ? list(c.thoughts) : BUNDLED.thoughts,
    affirmations: list(c.affirmations).length ? list(c.affirmations) : BUNDLED.affirmations,
    audio: (c.audio ?? []).filter((t) => t?.feeling && t?.voice && /^[0-9a-f]{6,64}$/.test(t?.version ?? '')),
  };
}

let content = BUNDLED;
let contentLoad = null;
const contentSubs = new Set();
const setContent = (c) => {
  content = normalize(c);
  contentSubs.forEach((f) => f(content));
};

/** Loads the saved copy, then the server copy. Safe to call many times. */
export function loadContent() {
  contentLoad ??= (async () => {
    const saved = await cache.get('content');
    if (saved) setContent(saved);
    try {
      const fresh = await api.content();
      setContent(fresh);
      cache.set('content', fresh);
    } catch {
      // offline: keep the saved or bundled copy
    }
  })();
  return contentLoad;
}

export function useContent() {
  const [c, setC] = useState(content);
  useEffect(() => {
    contentSubs.add(setC);
    loadContent();
    return () => contentSubs.delete(setC);
  }, []);
  return c;
}

/* ---------- Option labels (GET /v1/config) ---------- */

let labels = {};
const labelSubs = new Set();
const GROUPS = { genders: 'genders', ageRanges: 'ageRanges', goals: 'goals', helps: 'helps' };

/** Called by the store with each config it receives. */
export function setLiveOptions(options) {
  if (!options) return;
  const next = {};
  for (const g of Object.keys(GROUPS)) {
    for (const o of options[g] ?? []) if (o?.key && o?.label) next[`${g}:${o.key}`] = o.label;
  }
  labels = next;
  labelSubs.forEach((f) => f(labels));
}

// Bundled tuples keep their keys and icons; only the label is swapped. The label is the
// last item of each tuple ([key, label] for ages, [key, icon, label] for the rest).
const overlay = (group, list) =>
  list.map((t) => {
    const l = labels[`${group}:${t[0]}`];
    return l ? [...t.slice(0, -1), l] : t;
  });

export function useOptions() {
  const [, bump] = useState(labels);
  useEffect(() => {
    labelSubs.add(bump);
    return () => labelSubs.delete(bump);
  }, []);
  return {
    GENDERS: overlay('genders', GENDERS),
    AGES: overlay('ageRanges', AGES),
    GOALS: overlay('goals', GOALS),
    HELPS: overlay('helps', HELPS),
  };
}

/* ---------- Activity queue (F13, F23, F37) ---------- */

// Events wait here until the server confirms them. They follow backend/src/routes/sync.ts
// exactly (strict objects), because mockApi accepts more than the server does.
const QUEUE = 'activityQueue';
let queue = null;
let sending = null;

async function loadQueue() {
  queue ??= (await cache.get(QUEUE)) ?? [];
  return queue;
}

export async function queueEvents(events) {
  const q = await loadQueue();
  const known = new Set(q.map((e) => e.id));
  const fresh = events.filter((e) => !known.has(e.id));
  queue = [...q, ...fresh];
  cache.set(QUEUE, queue);
  trackActivity(fresh); // consent-gated; does nothing unless analytics is on
  return flushActivity();
}

/** Sends waiting events in batches of 100. A batch the server rejects (400) is dropped, so
    one bad event can never block the queue; offline batches wait for the next try. */
export function flushActivity() {
  sending ??= (async () => {
    try {
      await loadQueue();
      while (queue.length) {
        const batch = queue.slice(0, 100);
        try {
          const { synced = [] } = await api.logActivity(batch);
          const done = new Set([...synced, ...batch.map((e) => e.id)]);
          queue = queue.filter((e) => !done.has(e.id));
        } catch (e) {
          if (e?.status !== 400) break;
          const dropped = new Set(batch.map((x) => x.id));
          queue = queue.filter((x) => !dropped.has(x.id));
        }
        cache.set(QUEUE, queue);
      }
    } finally {
      sending = null;
    }
  })();
  return sending;
}

/** Deleting the account: unsent history must not move to the next guest. */
export async function clearActivityQueue() {
  queue = [];
  cache.set(QUEUE, queue);
}

// Builders for the four event kinds the server accepts.
const at = () => new Date().toISOString();
export const events = {
  session: ({ id = uuid(), occurredAt = at(), minutes, practice, ref }) => ({
    id, kind: 'session', occurredAt, minutes: Math.max(0, Math.min(180, Math.round(minutes))), data: { practice, ...(ref ? { ref } : {}) },
  }),
  // The app shows still / settling / rough; the server stores better / calmer / struggling.
  checkin: ({ id = uuid(), occurredAt = at(), felt, feeling }) => ({
    id, kind: 'checkin', occurredAt, minutes: 0,
    data: { result: { still: 'better', settling: 'calmer', rough: 'struggling' }[felt], ...(feeling ? { feeling } : {}) },
  }),
  walk: ({ id = uuid(), occurredAt = at(), minutes, steps, goalMinutes }) => ({
    id, kind: 'walk', occurredAt, minutes: Math.max(0, Math.min(300, Math.round(minutes))),
    data: { steps: Math.max(0, Math.min(100000, Math.round(steps || 0))), goalMinutes: Math.max(1, Math.min(60, Math.round(goalMinutes || 1))) },
  }),
  read: ({ id = uuid(), occurredAt = at(), minutes, readId }) => ({
    id, kind: 'read', occurredAt, minutes: Math.max(0, Math.min(120, Math.round(minutes || 0))), data: { readId },
  }),
};

export const FELT_FROM_RESULT = { better: 'still', calmer: 'settling', struggling: 'rough' };
