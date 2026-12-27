import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import Press from '../components/Press';
import { Squig } from '../components/Sea';
import { useVoicePlayer } from '../components/VoicePlayer';
import { useReducedMotion } from '../components/motion';
import {
  B, Body, GoButton, Header, LighthouseIcon, Lines, PAD, PauseIcon, PickList, PlayIcon, Poster, RoundButton, Scene, Small, TextButton,
} from '../components/v11';
import { useStore } from '../store';
import { COLORS, FEELS, FONT, feelScene, useScenes } from '../theme';
import { FEELINGS } from '../content';
import { logReset, setFelt } from '../tides';
import { events, queueEvents, uuid } from '../live';

const byKey = (k) => FEELINGS.find((f) => f.key === k) || FEELINGS[0];
const ORDER = ['anxious', 'sad', 'lonely', 'angry', 'overwhelmed']; // as in the design, calm to heavy
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);

// Wavy top edge of a feeling band (edge() in the design). Drawn over two widths with a
// whole number of waves, then slid sideways and looped, so each band's water moves:
// choppy feelings faster, heavy ones slower, neighbours in opposite directions.
function Edge({ color, amp, i, speed = 1 }) {
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const t = useState(() => new Animated.Value(0))[0];
  const cycles = 2 + (i % 2);
  const h = Math.min(4, amp / 6);
  let d = 'M0 12 ';
  for (let x = 0; x <= 720; x += 6) d += `L${x} ${(6 + h * Math.sin((x / 360) * Math.PI * 2 * cycles + i)).toFixed(1)} `;
  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: Math.round(9000 / Math.max(0.5, speed)), easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [t, speed, still]);
  const x = t.interpolate({ inputRange: [0, 1], outputRange: i % 2 ? [-width, 0] : [0, -width] });
  return (
    <View pointerEvents="none" style={styles.edge}>
      <Animated.View style={{ width: width * 2, height: 12, transform: [{ translateX: x }] }}>
        <Svg width={width * 2} height={12} viewBox="0 0 720 12" preserveAspectRatio="none">
          <Path d={`${d}L720 12Z`} fill={color} />
        </Svg>
      </Animated.View>
    </View>
  );
}

// F19. What's the water like right now? Five stacked bands of sea, one per feeling.
// Tap one and its water rises to cover the screen, then the reset opens on that feeling.
// Listen or step by step follows the "reset style" setting in me.
export function ComfortMe({ navigation }) {
  const SCENES = useScenes();
  const s = useStore();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const still = useReducedMotion();
  const S = SCENES.mist;
  const refs = useRef({});
  const [flood, setFlood] = useState(null); // { k, from }
  const rise = useState(() => new Animated.Value(0))[0];

  // Coming back to this screen: the water drains away again.
  useEffect(() => navigation.addListener('focus', () => setFlood(null)), [navigation]);

  const begin = (k) => {
    if (flood) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const go = () => navigation.navigate(s.mode === 'steps' ? 'StepJourney' : 'AudioJourney', { k });
    if (still) return go();
    const band = refs.current[k];
    const start = (from) => {
      setFlood({ k, from });
      rise.setValue(0);
      Animated.timing(rise, { toValue: 1, duration: 650, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true }).start(go);
    };
    if (band?.measureInWindow) band.measureInWindow((x, y) => start(y || height / 2));
    else start(height / 2);
  };

  const look = flood ? FEELS[flood.k] : null;
  return (
    <View style={{ flex: 1 }}>
      <Scene scene={S} sea={false} contentStyle={{ paddingHorizontal: 0 }}>
        <View style={{ paddingHorizontal: PAD }}>
          <Header scene={S} left={<RoundButton scene={S} label="Close" />} />
          <Poster size="d2" color={S.fg} style={{ marginTop: 16, marginBottom: 28 }}>what’s the water <B>like right now?</B></Poster>
        </View>
        <View style={{ flex: 1 }}>
          {ORDER.map((k, i) => {
            const f = byKey(k);
            const fl = FEELS[k];
            const band = fl.band || fl.sea;
            const ink = fl.lite ? COLORS.moon : COLORS.night;
            return (
              <Press
                key={k}
                ref={(r) => { refs.current[k] = r; }}
                onPress={() => begin(k)}
                scaleTo={0.99}
                accessibilityRole="button"
                accessibilityLabel={`${f.label}. ${f.line.replace(/\.$/, '')}. Begin my 10-minute reset`}
                style={[styles.band, { backgroundColor: band, flex: 1, paddingBottom: i === ORDER.length - 1 ? insets.bottom + 6 : 0 }]}
              >
                <Edge color={band} amp={fl.amp} i={i} speed={fl.speed} />
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: FONT.displaySemi, fontSize: 30, lineHeight: 34, letterSpacing: -1, paddingRight: 4, color: ink }}>{f.label.toLowerCase()}</Text>
                    <Text style={{ fontFamily: FONT.sans, fontSize: 13, color: ink, marginTop: 4 }}>{f.line}</Text>
                  </View>
                  <View style={[styles.beginDot, { width: 40, height: 40, backgroundColor: fl.lite ? 'rgba(247,241,229,0.18)' : 'rgba(22,30,51,0.12)' }]}>
                    <PlayIcon size={16} color={ink} />
                  </View>
                </View>
              </Press>
            );
          })}
        </View>
      </Scene>
      {flood ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.flood,
            { height: height + 60, backgroundColor: look.band || look.sea, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [flood.from, -40] }) }] },
          ]}
        >
          <Edge color={look.sea} amp={look.amp * 2} i={2} speed={look.speed * 2} />
        </Animated.View>
      ) : null}
    </View>
  );
}

// Older links (chat, saved) still open these two. They lead into the same reset.
export function FeelingIntro({ navigation, route }) {
  const f = byKey(route.params?.k);
  const S = feelScene(f.key);
  return (
    <Scene scene={S} sea={{ base: 560, amp: FEELS[f.key].amp, freq: FEELS[f.key].freq, speed: FEELS[f.key].speed, turtle: true, tx: 200, face: FEELS[f.key].amp >= 15 ? 'worried' : 'open' }}>
      <Header scene={S} left={<RoundButton scene={S} label="Close" />} />
      <Poster color={S.fg} style={{ marginTop: 30 }}>{lower(f.title.replace('?', ''))}<B>?</B></Poster>
      <Body color={S.fg2} style={{ marginTop: 14, maxWidth: 360 }}>{f.intro}</Body>
      <View style={[styles.foot, { position: 'absolute', left: PAD, right: PAD, bottom: 40 }]}>
        <Small color={S.fg}>about 10 minutes</Small>
        <GoButton scene={S} label="Start my reset" onPress={() => navigation.navigate('ChooseMode', { k: f.key })} />
      </View>
    </Scene>
  );
}

export function ChooseMode({ navigation, route }) {
  const SCENES = useScenes();
  const f = byKey(route.params?.k);
  const s = useStore();
  const [mode, setMode] = useState(s.mode);
  const S = SCENES.mist;
  return (
    <Scene scene={S} sea={{ base: 700, amp: 4, freq: 1.4, speed: 0.8 }}>
      <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} />
      <Poster size="d2" color={S.fg} style={{ marginTop: 18 }}>how would you like <B>to reset?</B></Poster>
      <Small color={S.fg2} style={{ marginTop: 8, marginBottom: 20 }}>Both are the same reset. Audio flows on its own; step by step lets you pause between parts.</Small>
      <PickList
        scene={S}
        sub
        options={[['audio', 'listen', '10 minutes, one guided track'], ['steps', 'step by step', '5 short steps at your own pace']]}
        value={mode}
        onChange={setMode}
      />
      <View style={[styles.foot, { position: 'absolute', left: PAD, right: PAD, bottom: 40, justifyContent: 'flex-end' }]}>
        <GoButton scene={S} label="Continue" onPress={() => navigation.navigate(mode === 'audio' ? 'AudioJourney' : 'StepJourney', { k: f.key })} />
      </View>
    </Scene>
  );
}

// Shared top of the reset: close, title, save, help, then timer / step marks.
function ResetTop({ f, S, s, onHelp, children }) {
  const saved = s.isSaved(f.key);
  return (
    <>
      <Header
        scene={S}
        left={<RoundButton scene={S} label="End the reset" />}
        middle={FEELS[f.key].title}
        onHelp={onHelp}
        right={
          <Press haptic onPress={() => s.toggleSaved(f.key)} accessibilityRole="button" accessibilityLabel={saved ? 'Remove from saved' : 'Save this reset'} accessibilityState={{ selected: saved }} style={[styles.round, { backgroundColor: 'rgba(18,24,38,0.07)' }]}>
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={saved ? S.fg : 'none'} stroke={S.fg} strokeWidth={1.8} />
            </Svg>
          </Press>
        }
      />
      {children}
    </>
  );
}

function Marks({ index, color }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 20 }} accessibilityLabel={`Step ${index + 1} of 5`}>
      {[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: color, opacity: i <= index ? 1 : 0.22 }} />)}
    </View>
  );
}

// Real minutes spent in a step reset, from when its screen opened. Audio resets count only
// time actually playing. Tides count this, not a fixed 10, so finishing early never inflates calm minutes.
const minutesSince = (t) => Math.max(1, Math.min(60, Math.round((Date.now() - t) / 60000)));
const trackPlaying = (l, playing) => {
  if (playing) {
    if (l.since === null) l.since = Date.now();
  } else if (l.since !== null) {
    l.total += Date.now() - l.since;
    l.since = null;
  }
};
const listenedMinutes = (l) => {
  const ms = l.total + (l.since !== null ? Date.now() - l.since : 0);
  return Math.max(1, Math.min(60, Math.round(ms / 60000)));
};

// F20 to F22, the signature screen. The sea takes the feeling's colour and calms as the
// reset goes on. -10 / pause / +10, and a her / his voice switch.
export function AudioJourney({ navigation, route }) {
  const f = byKey(route.params?.k);
  const s = useStore();
  const insets = useSafeAreaInsets();
  const S = feelScene(f.key);
  const look = FEELS[f.key];
  const voice = s.voice === 'male' ? 'male' : 'female';
  const listened = useRef({ total: 0, since: null });
  const done = useRef(false);
  const onPlayingChange = (playing) => trackPlaying(listened.current, playing);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    navigation.replace('Complete', { k: f.key, mins: listenedMinutes(listened.current) });
  };
  const p = useVoicePlayer(voice, { feeling: f.key, onFinish: finish, onPlayingChange });
  const prog = p.duration ? Math.min(1, p.current / p.duration) : 0;
  const si = Math.min(4, Math.floor(prog * 5));
  const st = f.steps[si];
  const cap = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    cap.setValue(0);
    Animated.timing(cap, { toValue: 1, duration: 800, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [si, cap]);

  return (
    <Scene
      scene={S}
      sea={{ base: 560, amp: look.amp * (1 - prog) + 1.5, freq: look.freq, speed: look.speed * (1 - prog * 0.7), turtle: true, tx: 180, face: prog < 0.5 ? (look.amp >= 15 ? 'worried' : 'open') : 'calm' }}
    >
      <ResetTop f={f} S={S} s={s} onHelp={() => { if (p.playing) p.toggle(); navigation.navigate('Support'); }}>
        <View style={styles.jt}>
          <Text style={[styles.clock, { color: S.fg }]} accessibilityLabel={`${fmt(p.duration - p.current)} left`}>{p.loaded ? fmt(p.duration - p.current) : '–:––'}</Text>
          <Small color={S.fg2} style={{ textAlign: 'right' }}>{p.loaded ? `left of\n${fmt(p.duration)}` : ''}</Small>
        </View>
        <Marks index={si} color={S.fg} />
        <Small color={S.fg2} style={{ marginTop: 26, fontFamily: FONT.sansMedium, fontSize: 13 }}>{`${si + 1} · ${st.title.toLowerCase()}`}</Small>
        <Animated.Text style={[styles.cap, { color: S.fg, opacity: cap, transform: [{ translateY: cap.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
          {st.body.toLowerCase()}
        </Animated.Text>
      </ResetTop>
      <View style={[styles.ctrl, { bottom: insets.bottom + 24 }]}>
        <View style={styles.rw}>
          <Press onPress={() => p.skip(-1)} accessibilityRole="button" accessibilityLabel="Back 10 seconds" style={styles.sk}>
            <Text style={styles.skt}>−10</Text>
          </Press>
          <Press scaleTo={0.92} onPress={p.toggle} disabled={!p.loaded} accessibilityRole="button" accessibilityLabel={p.playing ? 'Pause' : 'Play'} style={[styles.pp, { opacity: p.loaded ? 1 : 0.5 }]}>
            {p.playing ? <PauseIcon size={26} color={COLORS.night} /> : <PlayIcon size={26} color={COLORS.night} />}
          </Press>
          <Press onPress={() => p.skip(1)} accessibilityRole="button" accessibilityLabel="Forward 10 seconds" style={styles.sk}>
            <Text style={styles.skt}>+10</Text>
          </Press>
        </View>
        <View style={{ flexDirection: 'row', gap: 18, marginTop: 18 }} accessibilityRole="radiogroup">
          {[['female', 'her voice'], ['male', 'his voice']].map(([k, l]) => {
            const on = voice === k;
            return (
              <Press key={k} onPress={() => s.setVoice(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={l} hitSlop={10} style={{ minHeight: 32, justifyContent: 'center' }}>
                <Text style={{ fontFamily: FONT.sansMedium, fontSize: 14, color: on ? COLORS.moon : '#C9D0DA', borderBottomWidth: 1, borderBottomColor: on ? COLORS.moon : 'transparent', paddingBottom: 2 }}>{l}</Text>
              </Press>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
          {p.demo ? <Small color="#E8E4DC" style={{ fontSize: 11.5 }}>demo narration</Small> : null}
          <TextButton title="finish now" color={COLORS.moon} size={12} underline onPress={finish} style={{ minHeight: 36 }} />
        </View>
        {p.error ? (
          <View style={{ marginTop: 10, alignItems: 'center' }} accessibilityLiveRegion="polite">
            <Small color={COLORS.moon} style={{ textAlign: 'center' }}>The voice couldn’t play just now. Check your volume and connection, or read the same steps instead.</Small>
            <View style={{ flexDirection: 'row', gap: 22 }}>
              <TextButton title="try again" color={COLORS.moon} size={13} underline onPress={p.toggle} />
              <TextButton title="read the steps" color={COLORS.moon} size={13} underline onPress={() => navigation.replace('StepJourney', { k: f.key })} />
            </View>
          </View>
        ) : null}
      </View>
    </Scene>
  );
}

// The same reset, one step at a time.
export function StepJourney({ navigation, route }) {
  const f = byKey(route.params?.k);
  const s = useStore();
  const insets = useSafeAreaInsets();
  const S = feelScene(f.key);
  const look = FEELS[f.key];
  const [i, setI] = useState(0);
  const [started] = useState(() => Date.now());
  const st = f.steps[i];
  const last = i === f.steps.length - 1;
  const prog = i / (f.steps.length - 1);
  return (
    <Scene scene={S} sea={{ base: 560, amp: look.amp * (1 - prog) + 1.5, freq: look.freq, speed: look.speed * (1 - prog * 0.7), turtle: true, tx: 180, face: prog < 0.5 ? (look.amp >= 15 ? 'worried' : 'open') : 'calm' }}>
      <ResetTop f={f} S={S} s={s}>
        <Marks index={i} color={S.fg} />
        <Small color={S.fg2} style={{ marginTop: 26, fontFamily: FONT.sansMedium, fontSize: 13 }}>{`${i + 1} · ${st.title.toLowerCase()} · about ${st.mins} min`}</Small>
        <Text style={[styles.cap, { color: S.fg }]}>{st.body.toLowerCase()}</Text>
      </ResetTop>
      <View style={[styles.foot, { position: 'absolute', left: PAD, right: PAD, bottom: insets.bottom + 30 }]}>
        <Lines total={f.steps.length} index={i} color={COLORS.moon} fill />
        <GoButton
          scene={S}
          bg={COLORS.moon}
          fg={COLORS.night}
          label={last ? 'Finish the reset' : 'Next step'}
          onPress={() => (last ? navigation.replace('Complete', { k: f.key, mins: minutesSince(started) }) : setI(i + 1))}
        />
      </View>
    </Scene>
  );
}

// F23. How's the water now? Three answers, stored as before (Better / A little calmer /
// Still struggling), drawn as still / settling / rough. Rough offers the lighthouse.
const MOODS = [
  ['still', 'still', 1.5],
  ['settling', 'settling', 6],
  ['rough', 'rough', 24],
];

export function Complete({ navigation, route }) {
  const SCENES = useScenes();
  const f = route.params?.k ? byKey(route.params.k) : null;
  const s = useStore();
  const insets = useSafeAreaInsets();
  const [felt, setFeltState] = useState(null);
  const [entry, setEntry] = useState(null);
  // One check-in per Complete screen. The server keeps the first copy of an event id, so the
  // answer is sent once: a few seconds after the last tap, or sooner if the person leaves the
  // screen or the app goes to the background (so closing the app doesn't lose it).
  const checkin = useRef({ id: uuid(), felt: null, at: null, sent: false });
  const sendTimer = useRef(null);
  const feeling = f?.key;
  const sendCheckin = useCallback(() => {
    clearTimeout(sendTimer.current);
    const c = checkin.current;
    if (!c.felt || c.sent) return;
    checkin.current = { ...c, sent: true };
    queueEvents([events.checkin({ id: c.id, occurredAt: c.at, felt: c.felt, feeling })]);
  }, [feeling]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') sendCheckin();
    });
    return () => sub.remove();
  }, [sendCheckin]);
  const S = SCENES.dusk;
  const mins = route.params?.mins ?? 1;
  useEffect(() => {
    s.completeSession();
    // A reset counts the minutes actually spent in it; a practice from the list counts a few.
    const practice = route.params?.practice ?? 'comfort';
    logReset(f ? mins : 3, { practice, ref: f?.key ?? route.params?.ref }).then(setEntry);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    return () => sendCheckin();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const m = MOODS.find((x) => x[0] === felt);
  const choose = (k) => {
    Haptics.selectionAsync();
    setFeltState(k);
    if (!checkin.current.sent) {
      checkin.current = { ...checkin.current, felt: k, at: new Date().toISOString() };
      clearTimeout(sendTimer.current);
      sendTimer.current = setTimeout(sendCheckin, 4000);
    }
    if (entry) setFelt(entry, k);
  };
  return (
    <Scene scene={S} sea={{ base: 430, amp: m ? m[2] : 12, freq: 1.7, speed: m ? (m[2] > 10 ? 2 : 1) : 1.4, turtle: true, tx: 200, face: !m ? 'open' : m[0] === 'rough' ? 'worried' : m[0] === 'still' ? 'happy' : 'open' }}>
      <Header scene={S} left={<Small color={S.fg2}>{f ? `reset done · ${mins} ${mins === 1 ? 'minute' : 'minutes'}` : 'practice done'}</Small>} />
      <Poster color={S.fg} style={{ marginTop: 22 }}>how’s the <B>water now?</B></Poster>

      <View style={[styles.scale, { bottom: insets.bottom + (m ? (m[0] === 'rough' ? 220 : 120) : 110) }]} accessibilityRole="radiogroup">
        {MOODS.map(([k, l, a]) => {
          const on = felt === k;
          return (
            <Press key={k} haptic={false} onPress={() => choose(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={l} style={[styles.mood, on && { backgroundColor: S.dark ? 'rgba(244,239,230,0.1)' : 'rgba(18,24,38,0.07)' }]}>
              <Squig amp={a} color={on ? S.fg : S.fg2} />
              <Text style={{ fontFamily: FONT.sansMedium, fontSize: 13, color: on ? S.fg : S.fg2 }}>{l}</Text>
            </Press>
          );
        })}
      </View>

      <View style={{ position: 'absolute', left: PAD, right: PAD, bottom: insets.bottom + 24 }}>
        {m && m[0] === 'rough' ? (
          <View style={styles.lh}>
            <Text style={{ fontFamily: FONT.light, fontSize: 20, lineHeight: 24, color: COLORS.moon }}>thank you for telling me. you don’t have to sit with this alone.</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12, flexWrap: 'wrap' }}>
              <Press haptic onPress={() => navigation.navigate('Support')} accessibilityRole="button" accessibilityLabel="Go to the lighthouse" style={styles.callb}>
                <LighthouseIcon size={18} />
                <Text style={{ fontFamily: FONT.sansSemi, fontSize: 14, color: COLORS.night }}>go to the lighthouse</Text>
              </Press>
              <TextButton title="breathe first" color={COLORS.moon} underline onPress={() => navigation.navigate('Breathe')} />
            </View>
          </View>
        ) : (
          <>
            {m ? <Small color={S.fg2} style={{ fontSize: 13 }}>Saved to your tides for today.</Small> : null}
            {f && !m ? <Small color={S.fg2} style={{ fontSize: 13, marginBottom: 4 }}>{`One tiny reset: ${lower(f.tiny)}`}</Small> : null}
            <TextButton title="back to now" color={S.fg} size={17} arrow onPress={() => navigation.popToTop()} />
          </>
        )}
      </View>
    </Scene>
  );
}

const styles = StyleSheet.create({
  band: { justifyContent: 'center', paddingHorizontal: PAD, paddingTop: 6 },
  edge: { position: 'absolute', left: 0, right: 0, top: -11, height: 12, overflow: 'hidden' },
  flood: { position: 'absolute', left: 0, right: 0, top: 0 },
  begin: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  beginDot: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  jt: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 22 },
  clock: { fontFamily: FONT.light, fontSize: 76, lineHeight: 80, letterSpacing: -3.2, paddingRight: 6, fontVariant: ['tabular-nums'] },
  cap: { marginTop: 8, fontFamily: FONT.light, fontSize: 29, lineHeight: 37, letterSpacing: -0.9, minHeight: 130 },
  ctrl: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  rw: { flexDirection: 'row', alignItems: 'center', gap: 34 },
  sk: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center' },
  skt: { fontFamily: FONT.sansMedium, fontSize: 15, color: '#F2EEE8' },
  pp: { width: 78, height: 78, borderRadius: 39, backgroundColor: COLORS.moon, alignItems: 'center', justifyContent: 'center' },
  scale: { position: 'absolute', left: PAD, right: PAD, flexDirection: 'row', justifyContent: 'space-around', gap: 4 },
  mood: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 10, borderRadius: 14, minHeight: 64 },
  lh: { padding: 16, borderRadius: 16, backgroundColor: 'rgba(14,22,38,0.86)' },
  callb: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: COLORS.moon },
});
