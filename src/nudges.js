import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { channelIf, ensureNotifications } from './notify';

// Nudges, scheduled on the phone (no server needed). F39: when the person picked times
// ("HH:MM"), nudges come at exactly those times with a message suited to the time of day;
// otherwise at random times in two of the three day slots.
// Each app open wipes the queued nudges and schedules a fresh set for the
// next DAYS days, so the times and messages keep changing and the queue never runs dry
// while the user keeps opening the app. Tapping a nudge opens `screen`.

const DAYS = 7;
const PER_DAY = 2; // out of the 3 slots below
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

function randomTimeIn(day, [from, to]) {
  const d = new Date(day);
  const minutes = from * 60 + Math.floor(Math.random() * (to - from) * 60);
  d.setHours(0, minutes, 0, 0);
  return d;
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

export async function cancelNudges() {
  if (Platform.OS === 'web') return;
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      all.filter((n) => n.content?.data?.kind === KIND).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
  } catch {}
}

const slotOf = (hour) => (hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening');

export async function scheduleNudges(name = 'friend', times = []) {
  if (!(await ensureNotifications())) return 0;
  await cancelNudges();

  const now = Date.now();
  const soonest = now + 30 * 60 * 1000; // never fire right after the user leaves the app
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let lastBody = null;
  let count = 0;

  for (let i = 0; i < DAYS; i++) {
    const day = new Date(today);
    day.setDate(today.getDate() + i);
    const plan = times.length
      ? times.map((t) => {
          const [h, m] = t.split(':').map(Number);
          const at = new Date(day);
          at.setHours(h, m, 0, 0);
          return [slotOf(h), at];
        })
      : sample(Object.keys(SLOTS), PER_DAY).map((slot) => [slot, randomTimeIn(day, SLOTS[slot])]);
    for (const [slot, at] of plan) {
      if (at.getTime() < soonest) continue;
      const options = MESSAGES.filter((m) => m.slot === slot && m.body !== lastBody);
      const m = pick(options);
      lastBody = m.body;
      try {
        await Notifications.scheduleNotificationAsync({
          content: { title: fill(m.title, name), body: fill(m.body, name), data: { kind: KIND, screen: m.screen } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, ...channelIf('nudges') },
        });
        count++;
      } catch {}
    }
  }
  return count;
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
