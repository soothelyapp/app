import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { B, Body, Choices, GoButton, Header, Icon, Pill, Poster, Row, RoundButton, Scene, Small, TextButton } from '../components/v11';
import { useStore } from '../store';
import { cancelNotification, ensureNotifications, notifyIn, notifyNow } from '../notify';
import { COLORS, FONT, useScenes } from '../theme';

/*
  Mindful walk tracker.
  Steps come from the accelerometer (Expo Go on Android does not allow the system
  step counter), using a simple peak detector on acceleration magnitude:
  a step is a rise above STEP_G followed by a fall, at least MIN_GAP ms apart.
  "Walking" = the signal has been varying in the last ~2 seconds.
*/
const GOALS = [5, 10, 15, 20];
const KEEP_AWAKE_TAG = 'soothely-walk';
const STEP_G = 1.18;
const MIN_GAP = 280;
const MILESTONE = 250;
const human = (s) => (s < 60 ? `${Math.round(s)} sec` : `${Math.round(s / 60)} min`);
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function Walk({ navigation }) {
  const SCENES = useScenes();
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

  // Keep the screen awake while walking so the accelerometer keeps counting steps.
  useEffect(() => {
    if (state !== 'running') return undefined;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [state]);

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
    store.addWalk({ id: Date.now(), label: human(total), steps: stepsRef.current, goal, seconds: total });
  }

  const pct = Math.min(1, elapsed / (goal * 60));
  const remaining = Math.max(0, goal * 60 - elapsed);
  const live = state === 'running';
  const statusLabel = sensor === 'none' ? 'Motion sensor unavailable' : !live ? (state === 'paused' ? 'Paused' : 'Ready') : moving ? 'Walking' : 'Still';

  const S = SCENES.mist;
  const dot = live && moving ? COLORS.ember : S.fg2;
  return (
    // The sea rises as the walk goes on: the water is the progress.
    <Scene scene={S} scroll sea={{ base: 735 - pct * 170, baseMs: 900, amp: live ? 5 : 3, freq: 1.4, speed: live ? 1.1 : 0.6, turtle: true, tx: 270, face: state === 'done' ? 'happy' : 'open' }}>
      <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} />
      <Poster size="d2" color={S.fg} style={{ marginTop: 16 }}>mindful <B>walk.</B></Poster>

      <View style={styles.jt}>
        <Text style={[styles.clock, { color: S.fg }]} accessibilityLabel={state === 'done' ? `${human(elapsed)} walked` : `${human(remaining)} left`}>{state === 'done' ? fmt(elapsed) : fmt(remaining)}</Text>
        <Small color={S.fg2} style={{ textAlign: 'right' }}>{state === 'done' ? 'walked' : `left of
${goal} minutes`}</Small>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }} accessibilityLiveRegion="polite">
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} />
        <Small color={S.fg} style={{ fontSize: 13 }}>{statusLabel.toLowerCase()}</Small>
      </View>

      <View style={{ flexDirection: 'row', gap: 28, marginTop: 22 }}>
        {[[sensor === 'none' ? '--' : String(steps), 'steps'], [sensor === 'none' ? '--' : `${((steps * 0.75) / 1000).toFixed(2)} km`, 'distance (approx.)'], [`${goal} min`, 'goal']].map(([v, l]) => (
          <View key={l}>
            <Text style={{ fontFamily: FONT.displaySemi, fontSize: 24, letterSpacing: -0.6, paddingRight: 2, color: S.fg, fontVariant: ['tabular-nums'] }}>{v}</Text>
            <Small color={S.fg2}>{l}</Small>
          </View>
        ))}
      </View>

      {banner && live ? <Small color="#B4602E" style={{ marginTop: 14, fontSize: 14 }}>{banner}</Small> : null}

      {state === 'idle' || state === 'done' ? (
        <>
          <Text style={[styles.h4, { color: S.fg2 }]}>how long would you like to walk?</Text>
          <Choices scene={S} size={16} gap={22} options={GOALS.map((g) => [g, `${g} min`])} value={goal} onChange={setGoal} />
          <Pill scene={S} title={state === 'done' ? 'Walk again' : 'Start walk'} onPress={start} style={{ marginTop: 22 }} />
        </>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24 }}>
          <TextButton title="end walk" color={S.fg} underline onPress={() => complete(false)} />
          <GoButton scene={S} icon={live ? 'pause' : 'play'} label={live ? 'Pause' : 'Resume'} onPress={live ? pause : start} />
        </View>
      )}

      {state === 'done' ? (
        <Body color={S.fg} style={{ marginTop: 14 }}>
          {`Walk saved: ${human(elapsed)}${sensor === 'ok' ? `, ${steps} steps` : ''}. Notice how your body feels now.`}
        </Body>
      ) : null}

      <Text style={[styles.h4, { color: S.fg2 }]}>notifications</Text>
      <Row
        scene={S}
        title={notifs === false ? 'notifications are off' : 'alert when the walk is done'}
        sub={notifs === false ? 'Allow them in your phone settings to get walk alerts' : `Plus a nudge every ${MILESTONE} steps`}
      />
      {/* Developer check only: hidden in store builds. */}
      {__DEV__ ? (
      <Row
        scene={S}
        title="send a test notification"
        sub="Check how walk alerts look on this phone"
        right={<Icon name="chev" size={16} color={S.fg2} />}
        onPress={async () => {
          const id = await notifyNow('Soothely', 'This is how your walk alerts will look.');
          setNotifs(!!id);
          if (!id) setBanner(null);
        }}
      />
      ) : null}

      {live && sensor === 'ok' ? (
        <Small color={S.fg2} style={{ marginTop: 12 }}>
          Keep Soothely open while you walk so your steps are counted.
        </Small>
      ) : null}

      {sensor === 'none' ? (
        <Small color={S.fg2} style={{ marginTop: 12 }}>
          {Platform.OS === 'web' ? 'Step counting needs a phone. The timer still works here.' : 'This device has no motion sensor, so only the timer is available.'}
        </Small>
      ) : null}

      {store.walks.length ? (
        <>
          <Text style={[styles.h4, { color: S.fg2 }]}>this session</Text>
          {store.walks.slice(0, 3).map((w) => (
            <Row key={w.id} scene={S} title={`${w.label} walk`} sub={`${w.steps} steps · goal ${w.goal} min`} />
          ))}
        </>
      ) : null}
      <View style={{ height: 160 }} />
    </Scene>
  );
}

const styles = StyleSheet.create({
  jt: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 22 },
  clock: { fontFamily: FONT.light, fontSize: 76, lineHeight: 80, letterSpacing: -3.2, paddingRight: 6, color: COLORS.night, fontVariant: ['tabular-nums'] },
  h4: { fontFamily: FONT.sansMedium, fontSize: 13, color: COLORS.slate, marginTop: 26, marginBottom: 10 },
});
