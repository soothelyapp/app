import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { channelIf, ensureNotifications } from './notify';

// Nudges, scheduled on the phone (no server needed). F39 / FR-08: repeating WEEKLY
// notifications (one per weekday 1..7, where 1 = Sunday, per slot/time), so reminders
// keep arriving even if the app is not opened for weeks. When the person picked times
// ("HH:MM", up to 3), nudges come at those times with a message suited to the time of day;
// otherwise at random times in two of the three day slots. At most 21 pending (well under
// iOS's 64-notification limit). Calls are serialised so the last schedule/cancel wins.
// Tapping a nudge opens `screen`.

const WEEKDAYS = 7;
const MAX_TIMES = 3;
const PER_DAY = 2; // out of the 3 slots below
const MAX_PENDING = WEEKDAYS * MAX_TIMES;
const KIND = 'nudge';

// [startHour, endHour) in local time. Nothing late at night or early morning.
const SLOTS = {
  morning: [8, 11],
  afternoon: [13, 17],
  evening: [19, 22],
};

// {name} is replaced with the user's name ("friend" if unset).
// Voice: short, witty, relatable, like the best food-delivery pushes. No emoji.
// Never guilt, fear or streak pressure: it's a mental health app.
const MESSAGES = [
  // Morning (8-11)
  { slot: 'morning', title: 'Good morning, {name}', body: 'Chai is brewing. So is your calm. Both take 2 minutes.', screen: 'Morning' },
  { slot: 'morning', title: 'Snooze button: 1. You: 0', body: 'Let’s even the score with a calm start.', screen: 'Morning' },
  { slot: 'morning', title: 'Today’s affirmation just dropped', body: 'Limited edition. Valid till midnight.', screen: 'Affirmations' },
  { slot: 'morning', title: 'Inbox: 47. Calm: 0.', body: 'Fix one of them in 60 seconds.', screen: 'Breathe' },
  { slot: 'morning', title: 'Breakfast for your brain', body: 'Five kind words. Zero calories. Fully filling.', screen: 'Affirmations' },
  { slot: 'morning', title: 'Main character energy, loading…', body: 'Two minutes of breathing to finish the download.', screen: 'Breathe' },
  { slot: 'morning', title: '{name}, how’s the weather inside?', body: 'Sunny, cloudy or stormy, we have a reset for it.', screen: 'ComfortMe' },

  // Afternoon (13-17)
  { slot: 'afternoon', title: 'Post-lunch slump has entered the chat', body: 'Kick it out in 60 seconds flat.', screen: 'TinyResets' },
  { slot: 'afternoon', title: 'Your shoulders called', body: 'They want to come down from your ears. Help them out.', screen: 'Breathe' },
  { slot: 'afternoon', title: 'Delivered in 10 minutes: peace', body: 'No delivery fee. No surge pricing. Just calm.', screen: 'ComfortMe' },
  { slot: 'afternoon', title: 'Brain on 3% battery?', body: 'Box breathing charges faster than any fast charger.', screen: 'Breathe' },
  { slot: 'afternoon', title: 'Steps today: suspiciously low', body: 'A 10-minute walk is waiting. We’ll do the counting.', screen: 'Walk' },
  { slot: 'afternoon', title: 'Back-to-back meetings?', body: 'Sneak a 1-minute reset between calls. We won’t tell.', screen: 'TinyResets' },
  { slot: 'afternoon', title: 'Overthinking, but make it productive', body: 'Name 5 things you can see. Instant ground control.', screen: 'Grounding' },
  { slot: 'afternoon', title: 'Craving something light?', body: 'A 3-minute read. Zero doomscroll. Full flavour.', screen: 'ReadList' },
  { slot: 'afternoon', title: 'Mood: buffering', body: 'Tell us what you’re feeling. We’ll take it from there.', screen: 'ComfortMe' },

  // Evening (19-22)
  { slot: 'evening', title: 'Day: done. You: survived.', body: 'That deserves a 3-minute wind down.', screen: 'Evening' },
  { slot: 'evening', title: 'Out for delivery: a good night’s sleep', body: 'Just needs one Sleep Breath to arrive.', screen: 'Breathe' },
  { slot: 'evening', title: 'Today had at least one good moment', body: 'Find it. Write it. Keep it.', screen: 'Reflection' },
  { slot: 'evening', title: 'Scrolling in bed again?', body: 'Respect. Now scroll somewhere that actually calms you.', screen: 'Breathe' },
  { slot: 'evening', title: 'Overthinking shift starts at 10 pm', body: 'Clock out early tonight. We’ll walk you through it.', screen: 'ComfortMe' },
  { slot: 'evening', title: 'Bedtime story, adult edition', body: 'A short read to switch your brain to night mode.', screen: 'ReadList' },
  { slot: 'evening', title: '{name}, your evening unwind is ready', body: 'Lights low. Shoulders down. Three slow minutes.', screen: 'Evening' },
  { slot: 'evening', title: 'Low-key, the best part of your day', body: 'Three minutes of doing absolutely nothing. Guided.', screen: 'Evening' },
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fill = (s, name) => s.replace(/\{name\}/g, name);

function randomHourMinute([from, to]) {
  const minutes = from * 60 + Math.floor(Math.random() * (to - from) * 60);
  return [Math.floor(minutes / 60), minutes % 60];
}

// Shuffles and returns `n` items without repeats.
function sample(arr, n) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

let gen = 0;
let queue = Promise.resolve();
function serial(fn) {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

async function clearScheduled() {
  if (Platform.OS === 'web') return;
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      all.filter((n) => n.content?.data?.kind === KIND).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
  } catch {}
}

export function cancelNudges() {
  const mine = ++gen;
  return serial(async () => {
    if (mine !== gen) return;
    await clearScheduled();
  });
}

const slotOf = (hour) => (hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening');

export function scheduleNudges(name = 'friend', times = []) {
  const mine = ++gen;
  return serial(async () => {
    if (mine !== gen) return 0;
    if (!(await ensureNotifications())) return 0;
    if (mine !== gen) return 0;
    await clearScheduled();
    if (mine !== gen) return 0;

    const pickedTimes = times.filter((t) => /^\d{1,2}:\d{2}$/.test(t)).slice(0, MAX_TIMES);
    let lastBody = null;
    let count = 0;

    for (let weekday = 1; weekday <= WEEKDAYS; weekday++) {
      const plan = pickedTimes.length
        ? pickedTimes.map((t) => {
            const [hour, minute] = t.split(':').map(Number);
            return [slotOf(hour), hour, minute];
          })
        : sample(Object.keys(SLOTS), PER_DAY).map((slot) => [slot, ...randomHourMinute(SLOTS[slot])]);
      for (const [slot, hour, minute] of plan) {
        if (mine !== gen) return count;
        if (count >= MAX_PENDING) return count;
        const options = MESSAGES.filter((m) => m.slot === slot && m.body !== lastBody);
        const m = pick(options);
        lastBody = m.body;
        try {
          await Notifications.scheduleNotificationAsync({
            content: { title: fill(m.title, name), body: fill(m.body, name), data: { kind: KIND, screen: m.screen } },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour, minute, ...channelIf('nudges') },
          });
          count++;
        } catch {}
      }
    }
    return count;
  });
}

// For testing: shows a random nudge right now.
export async function sendSampleNudge(name = 'friend') {
  if (!(await ensureNotifications())) return false;
  const m = pick(MESSAGES);
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title: fill(m.title, name), body: fill(m.body, name), data: { kind: 'nudge-sample', screen: m.screen } },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
