import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Accelerometer } from 'expo-sensors';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Press from '../components/Press';
import { Button, Card, Group, ListRow, Page, TopBar } from '../components/ui';
import { useStore } from '../store';
import { cancelNotification, ensureNotifications, notifyIn, notifyNow } from '../notify';
import { radius, type, useTheme } from '../theme';

/*
  Mindful walk tracker.
  Steps come from the accelerometer (Expo Go on Android does not allow the system
  step counter), using a simple peak detector on acceleration magnitude:
  a step is a rise above STEP_G followed by a fall, at least MIN_GAP ms apart.
  "Walking" = the signal has been varying in the last ~2 seconds.
*/
const GOALS = [5, 10, 15, 20];
const STEP_G = 1.18;
const MIN_GAP = 280;
const MILESTONE = 250;
const R = 92;
const CIRC = 2 * Math.PI * R;
const human = (s) => (s < 60 ? `${Math.round(s)} sec` : `${Math.round(s / 60)} min`);
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function Walk({ navigation }) {
  const { c } = useTheme();
  const store = useStore();
  const [goal, setGoal] = useState(10);
  const [state, setState] = useState('idle'); // idle | running | paused | done
  const [elapsed, setElapsed] = useState(0);
  const [steps, setSteps] = useState(0);
  const [moving, setMoving] = useState(false);
  const [sensor, setSensor] = useState('checking'); // checking | ok | none
  const [notifs, setNotifs] = useState(null); // null unknown, true, false
  const [banner, setBanner] = useState(null);

  const startedAt = useRef(0); // ms timestamp when current run segment started
  const banked = useRef(0); // seconds from earlier segments
  const notifId = useRef(null);
  const sub = useRef(null);
  const det = useRef({ above: false, last: 0, window: [] });
  const stepsRef = useRef(0);
  const nextMilestone = useRef(MILESTONE);

  useEffect(() => {
    Accelerometer.isAvailableAsync().then((ok) => setSensor(ok ? 'ok' : 'none')).catch(() => setSensor('none'));
    return () => stopSensor();
  }, []);

  // Timer: derived from wall-clock time so it stays right after the app was in the background.
  useEffect(() => {
    if (state !== 'running') return;
    const tick = () => {
      const e = banked.current + (Date.now() - startedAt.current) / 1000;
      setElapsed(e);
      if (e >= goal * 60) complete(true);
    };
    tick();
    const id = setInterval(tick, 500);
    const app = AppState.addEventListener('change', (s) => s === 'active' && tick());
    return () => { clearInterval(id); app.remove(); };
  }, [state, goal]);

  function startSensor() {
    if (sensor !== 'ok' || sub.current) return;
    Accelerometer.setUpdateInterval(50);
    sub.current = Accelerometer.addListener(({ x, y, z }) => {
      const m = Math.sqrt(x * x + y * y + z * z);
      const d = det.current;
      const now = Date.now();
      d.window.push(m);
      if (d.window.length > 40) d.window.shift();
      if (!d.above && m > STEP_G && now - d.last > MIN_GAP) {
        d.above = true;
        d.last = now;
        stepsRef.current += 1;
        setSteps(stepsRef.current);
        if (stepsRef.current >= nextMilestone.current) {
          notifyNow('Nice pace', `${nextMilestone.current} steps on this walk. Keep it gentle.`);
          setBanner(`${nextMilestone.current} steps. Keep it gentle.`);
          nextMilestone.current += MILESTONE;
        }
      } else if (d.above && m < 1.02) {
        d.above = false;
      }
      if (d.window.length >= 20) {
        const mean = d.window.reduce((a, b) => a + b, 0) / d.window.length;
        const sd = Math.sqrt(d.window.reduce((a, b) => a + (b - mean) ** 2, 0) / d.window.length);
        setMoving(sd > 0.07);
      }
    });
  }
  function stopSensor() {
    sub.current?.remove();
    sub.current = null;
    setMoving(false);
  }

  async function start() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const ok = await ensureNotifications();
    setNotifs(ok);
    if (state === 'idle' || state === 'done') {
      banked.current = 0;
      stepsRef.current = 0;
      nextMilestone.current = MILESTONE;
      setSteps(0);
      setElapsed(0);
      setBanner(null);
    }
    startedAt.current = Date.now();
    setState('running');
    startSensor();
    const remaining = goal * 60 - banked.current;
    notifId.current = await notifyIn(remaining, 'Walk complete', `You walked for ${goal} minutes. Take a slow breath and notice how you feel.`);
  }

  function pause() {
    Haptics.selectionAsync();
    banked.current += (Date.now() - startedAt.current) / 1000;
    setState('paused');
    stopSensor();
    cancelNotification(notifId.current);
    notifId.current = null;
  }

  function complete(reachedGoal) {
    if (state === 'running') banked.current += (Date.now() - startedAt.current) / 1000;
    const total = Math.min(banked.current, goal * 60);
    setElapsed(total);
    setState('done');
    stopSensor();
    if (!reachedGoal) cancelNotification(notifId.current);
    notifId.current = null;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    store.addWalk({ id: Date.now(), label: human(total), steps: stepsRef.current, goal });
  }

  const pct = Math.min(1, elapsed / (goal * 60));
  const remaining = Math.max(0, goal * 60 - elapsed);
  const live = state === 'running';
  const statusLabel = sensor === 'none' ? 'Motion sensor unavailable' : !live ? (state === 'paused' ? 'Paused' : 'Ready') : moving ? 'Walking' : 'Still';

  return (
    <Page>
      <TopBar title="Mindful walk" />

      <View style={styles.ringWrap}>
        <Svg width={220} height={220} viewBox="0 0 220 220">
          <Circle cx="110" cy="110" r={R} stroke={c.line} strokeWidth="10" fill="none" />
          <Circle
            cx="110" cy="110" r={R}
            stroke={c.accent} strokeWidth="10" fill="none" strokeLinecap="round"
            strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={CIRC * (1 - pct)}
            transform="rotate(-90 110 110)"
          />
        </Svg>
        <View style={styles.ringCenter} pointerEvents="none">
          <Text style={[styles.time, { color: c.text }]}>{state === 'done' ? fmt(elapsed) : fmt(remaining)}</Text>
          <Text style={[type.footnote, { color: c.secondary }]}>{state === 'done' ? 'walked' : 'remaining'}</Text>
        </View>
      </View>

      <View style={[styles.status, { backgroundColor: live && moving ? c.accentSoft : c.cardAlt }]} accessibilityLiveRegion="polite">
        <View style={[styles.dot, { backgroundColor: live && moving ? c.accent : c.tertiary }]} />
        <Text style={[type.subhead, { color: c.text, fontWeight: '600' }]}>{statusLabel}</Text>
      </View>

      <View style={styles.stats}>
        <Stat label="Steps" value={sensor === 'none' ? '--' : String(steps)} c={c} />
        <View style={[styles.vr, { backgroundColor: c.line }]} />
        <Stat label="Distance (approx.)" value={sensor === 'none' ? '--' : `${((steps * 0.75) / 1000).toFixed(2)} km`} c={c} />
        <View style={[styles.vr, { backgroundColor: c.line }]} />
        <Stat label="Goal" value={`${goal} min`} c={c} />
      </View>

      {banner && live ? (
        <Card tint="sun" style={styles.banner}>
          <Ionicons name="footsteps-outline" size={18} color={c.warm} />
          <Text style={[type.subhead, { color: c.text, flex: 1 }]}>{banner}</Text>
        </Card>
      ) : null}

      {state === 'idle' || state === 'done' ? (
        <>
          <Text style={[type.footnote, styles.label, { color: c.secondary }]}>How long would you like to walk?</Text>
          <View style={styles.goals}>
            {GOALS.map((g) => {
              const on = g === goal;
              return (
                <Press key={g} haptic scaleTo={0.95} onPress={() => setGoal(g)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                  style={[styles.goal, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.line }]}>
                  <Text style={[type.headline, { color: on ? c.onAccent : c.text }]}>{g}</Text>
                  <Text style={[type.caption, { color: on ? c.onAccent : c.secondary }]}>min</Text>
                </Press>
              );
            })}
          </View>
          <Button title={state === 'done' ? 'Walk again' : 'Start walk'} icon="walk-outline" onPress={start} style={{ marginTop: 18 }} />
        </>
      ) : (
        <View style={styles.row}>
          <Button variant="outline" title="End" onPress={() => complete(false)} style={{ flex: 1 }} />
          <Button title={live ? 'Pause' : 'Resume'} icon={live ? 'pause' : 'play'} onPress={live ? pause : start} style={{ flex: 2 }} />
        </View>
      )}

      {state === 'done' ? (
        <Card tint="lilac" style={[styles.banner, { marginTop: 14 }]}>
          <Ionicons name="checkmark-circle" size={20} color={c.accent} />
          <Text style={[type.subhead, { color: c.text, flex: 1 }]}>
            Walk saved: {human(elapsed)}{sensor === 'ok' ? `, ${steps} steps` : ''}. Notice how your body feels now.
          </Text>
        </Card>
      ) : null}

      <Text style={[type.footnote, styles.label, { color: c.secondary, marginTop: 24 }]}>Notifications</Text>
      <Group>
        <ListRow
          icon="notifications-outline"
          title={notifs === false ? 'Notifications are off' : 'Alert when the walk is done'}
          sub={notifs === false ? 'Allow them in your phone settings to get walk alerts' : `Plus a nudge every ${MILESTONE} steps`}
          right={<View />}
        />
        <ListRow
          icon="paper-plane-outline"
          title="Send a test notification"
          sub="Check how walk alerts look on this phone"
          last
          onPress={async () => {
            const id = await notifyNow('Soothely', 'This is how your walk alerts will look.');
            setNotifs(!!id);
            if (!id) setBanner(null);
          }}
        />
      </Group>

      {sensor === 'none' ? (
        <Text style={[type.footnote, { color: c.secondary, textAlign: 'center' }]}>
          {Platform.OS === 'web' ? 'Step counting needs a phone. The timer still works here.' : 'This device has no motion sensor, so only the timer is available.'}
        </Text>
      ) : null}

      {store.walks.length ? (
        <>
          <Text style={[type.footnote, styles.label, { color: c.secondary }]}>This session</Text>
          <Group>
            {store.walks.slice(0, 3).map((w, i, a) => (
              <ListRow key={w.id} icon="walk-outline" title={`${w.label} walk`} sub={`${w.steps} steps · goal ${w.goal} min`} right={<View />} last={i === a.length - 1} />
            ))}
          </Group>
        </>
      ) : null}
    </Page>
  );
}

function Stat({ label, value, c }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={[type.title3, { color: c.text, fontVariant: ['tabular-nums'] }]}>{value}</Text>
      <Text style={[type.caption, { color: c.secondary, marginTop: 2, textAlign: 'center' }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ringWrap: { alignSelf: 'center', width: 220, height: 220, marginTop: 6 },
  ringCenter: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  time: { fontSize: 44, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  status: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 34, borderRadius: radius.pill, marginTop: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stats: { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 6 },
  vr: { width: StyleSheet.hairlineWidth, height: 32 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, paddingVertical: 12 },
  label: { fontWeight: '600', marginTop: 18, marginBottom: 8, marginLeft: 4 },
  goals: { flexDirection: 'row', gap: 8 },
  goal: { flex: 1, height: 58, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 10, marginTop: 20 },
});
