// Tests for today's feeling and thought pool selection.
// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { startIndex, todaysFeeling, thoughtPool } from '../src/thoughts.js';

const localIso = (y, m, d, h = 12, min = 0) => new Date(y, m, d, h, min).toISOString();

test('todaysFeeling returns null when tides are empty or missing', () => {
  const now = new Date(2026, 11, 28, 15, 0);
  assert.equal(todaysFeeling([], now), null);
  assert.equal(todaysFeeling(null, now), null);
  assert.equal(todaysFeeling(undefined, now), null);
});

test('todaysFeeling returns the ref of the latest comfort entry on the same local day', () => {
  const now = new Date(2026, 11, 28, 18, 0);
  const tides = [
    { at: localIso(2026, 11, 28, 9, 0), practice: 'comfort', ref: 'sad' },
    { at: localIso(2026, 11, 28, 14, 30), practice: 'comfort', ref: 'anxious' },
    { at: localIso(2026, 11, 28, 11, 0), practice: 'comfort', ref: 'angry' },
    { at: localIso(2026, 11, 28, 16, 0), practice: 'breathe', ref: 'box' },
  ];
  assert.equal(todaysFeeling(tides, now), 'anxious');
});

test('todaysFeeling ignores other days and non-comfort practices', () => {
  const now = new Date(2026, 11, 28, 12, 0);
  const tides = [
    { at: localIso(2026, 11, 27, 23, 59), practice: 'comfort', ref: 'sad' },
    { at: localIso(2026, 11, 29, 0, 1), practice: 'comfort', ref: 'lonely' },
    { at: localIso(2026, 11, 28, 10, 0), practice: 'morning', ref: 'angry' },
    { at: localIso(2026, 11, 28, 11, 0), practice: 'walk', ref: 'overwhelmed' },
  ];
  assert.equal(todaysFeeling(tides, now), null);
});

test('todaysFeeling returns null when latest comfort ref is not one of the five feelings', () => {
  const now = new Date(2026, 11, 28, 12, 0);
  const tides = [
    { at: localIso(2026, 11, 28, 8, 0), practice: 'comfort', ref: 'sad' },
    { at: localIso(2026, 11, 28, 10, 0), practice: 'comfort', ref: 'happy' },
  ];
  assert.equal(todaysFeeling(tides, now), null);
  assert.equal(todaysFeeling([{ at: localIso(2026, 11, 28, 10, 0), practice: 'comfort' }], now), null);
});

test('todaysFeeling accepts all five allowed feelings', () => {
  const now = new Date(2026, 11, 28, 12, 0);
  for (const feeling of ['angry', 'anxious', 'sad', 'lonely', 'overwhelmed']) {
    const tides = [{ at: localIso(2026, 11, 28, 9, 0), practice: 'comfort', ref: feeling }];
    assert.equal(todaysFeeling(tides, now), feeling);
  }
});

const SAMPLE = [
  { id: '1', text: 'untagged a' },
  { id: '2', text: 'sad a', feeling: 'sad' },
  { id: '3', text: 'angry a', feeling: 'angry' },
  { id: '4', text: 'untagged b' },
  { id: '5', text: 'sad b', feeling: 'sad' },
  { id: '6', text: 'lonely a', feeling: 'lonely' },
];

test('thoughtPool returns all thoughts when feeling is absent or unknown', () => {
  assert.deepEqual(thoughtPool(SAMPLE, null), SAMPLE);
  assert.deepEqual(thoughtPool(SAMPLE, undefined), SAMPLE);
  assert.deepEqual(thoughtPool(SAMPLE, 'calm'), SAMPLE);
  assert.deepEqual(thoughtPool([], 'sad'), []);
});

test('thoughtPool puts matching first, then untagged, omitting rest when 3 or more', () => {
  const pool = thoughtPool(SAMPLE, 'sad');
  assert.deepEqual(pool.map((x) => x.id), ['2', '5', '1', '4']);
});

test('thoughtPool appends remaining thoughts when matching + untagged is fewer than 3', () => {
  const pool = thoughtPool(SAMPLE, 'angry');
  // 1 matching ('3') + 2 untagged ('1', '4') = 3 -> no rest appended
  assert.deepEqual(pool.map((x) => x.id), ['3', '1', '4']);

  const few = [
    { id: 'a', text: 'angry', feeling: 'angry' },
    { id: 'b', text: 'sad', feeling: 'sad' },
    { id: 'c', text: 'untagged' },
    { id: 'd', text: 'lonely', feeling: 'lonely' },
  ];
  // 1 matching ('a') + 1 untagged ('c') = 2 < 3 -> append remaining ('b', 'd')
  assert.deepEqual(thoughtPool(few, 'angry').map((x) => x.id), ['a', 'c', 'b', 'd']);
});

test('thoughtPool never returns an empty list for a non-empty input', () => {
  const onlyOther = [
    { id: 'x', text: 'sad', feeling: 'sad' },
    { id: 'y', text: 'lonely', feeling: 'lonely' },
  ];
  assert.deepEqual(thoughtPool(onlyOther, 'angry').map((x) => x.id), ['x', 'y']);
});

test('startIndex moves on each day and stays on matching thoughts', () => {
  assert.deepEqual([0, 1, 2, 5, 6].map((d) => startIndex(SAMPLE, null, d)), [0, 1, 2, 5, 0]);
  const pool = thoughtPool(SAMPLE, 'sad');
  assert.deepEqual([10, 11, 12].map((d) => pool[startIndex(pool, 'sad', d)].id), ['2', '5', '2']);
  assert.equal(startIndex([], null, 7), 0);
});
