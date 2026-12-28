// Pure helpers for picking today's feeling from tides and building the thought pool.
// A thought from the server may carry a feeling: one of angry|anxious|sad|lonely|overwhelmed.
// Key omitted = suits any feeling.

const FEELINGS = new Set(['angry', 'anxious', 'sad', 'lonely', 'overwhelmed']);

const sameLocalDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** Returns the ref of the latest 'comfort' tide entry on the same local day as `now`,
    only if ref is one of the five feelings, else null. */
export function todaysFeeling(tides, now = new Date()) {
  if (!Array.isArray(tides) || !tides.length) return null;
  let latest = null;
  let latestTime = -Infinity;
  for (const entry of tides) {
    if (!entry || entry.practice !== 'comfort' || !entry.at) continue;
    const d = new Date(entry.at);
    const time = d.getTime();
    if (Number.isNaN(time) || !sameLocalDay(d, now)) continue;
    if (time >= latestTime) {
      latestTime = time;
      latest = entry;
    }
  }
  return latest && FEELINGS.has(latest.ref) ? latest.ref : null;
}

const thoughtFeeling = (thought) => {
  const f = thought?.feeling;
  return FEELINGS.has(f) ? f : null;
};

/** Builds the thought pool for `feeling`:
    - no valid feeling -> all thoughts
    - with feeling -> matching ones first, then untagged; if fewer than 3, append the rest.
    Never returns an empty list when given a non-empty one. */
export function thoughtPool(thoughts, feeling) {
  if (!Array.isArray(thoughts) || !thoughts.length) return [];
  if (!FEELINGS.has(feeling)) return thoughts;
  const matching = [];
  const untagged = [];
  const rest = [];
  for (const thought of thoughts) {
    const f = thoughtFeeling(thought);
    if (f === feeling) matching.push(thought);
    else if (!f) untagged.push(thought);
    else rest.push(thought);
  }
  const pool = [...matching, ...untagged];
  return pool.length < 3 ? [...pool, ...rest] : pool;
}

/** Where the day starts: a new one each day, among the matching thoughts when there are any. */
export function startIndex(pool, feeling, dayNumber) {
  const matching = FEELINGS.has(feeling) ? pool.filter((x) => thoughtFeeling(x) === feeling).length : 0;
  const n = matching || pool.length;
  return n ? dayNumber % n : 0;
}
