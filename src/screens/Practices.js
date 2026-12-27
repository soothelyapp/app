import { useEffect, useId, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Linking, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Defs, RadialGradient, Stop, Path } from 'react-native-svg';
import Press from '../components/Press';
import { Squig } from '../components/Sea';
import {
  B, Body, Choices, GoButton, Header, Lines, NAV_H, PAD, Poster, RoundButton, Row, Scene, Small, TextButton,
} from '../components/v11';
import { useStore } from '../store';
import { COLORS, FONT, useScenes } from '../theme';
import { BREATHS, REFLECTIONS, TINY_RESETS, isCrisis } from '../content';
import { useContent } from '../live';
import { deleteEvening, saveEvening, useEvenings } from '../evening';

const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);

function HeartButton({ scene, on, onPress, size = 44 }) {
  return (
    <Press
      haptic
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={on ? 'Remove from saved' : 'Save'}
      accessibilityState={{ selected: on }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: scene.dark ? 'rgba(255,255,255,0.12)' : 'rgba(18,24,38,0.08)' }}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={on ? scene.fg : 'none'} stroke={scene.fg} strokeWidth={1.8} />
      </Svg>
    </Press>
  );
}

/* ---------- Intro used by Morning Glow and Evening Unwind ---------- */
function Intro({ scene, title, desc, bullets, onStart, sun, extra }) {
  const SCENES = useScenes();
  const S = SCENES[scene];
  const insets = useSafeAreaInsets();
  return (
    <Scene scene={S} sea={{ base: 540, amp: 4, freq: 1.2, speed: 0.6, behind: sun ? <Sun /> : null }}>
      <Header scene={S} left={<RoundButton scene={S} label="Close" />} middle="about 5 minutes" />
      <Poster color={S.fg} style={{ marginTop: 34 }}>{title[0]}<B>{title[1]}</B></Poster>
      <Body color={S.fg2} style={{ marginTop: 14, maxWidth: 360 }}>{desc}</Body>
      <View style={{ marginTop: 18, gap: 6 }}>
        {bullets.map((b) => (
          <View key={b} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 10, height: 2, borderRadius: 1, backgroundColor: COLORS.ember }} />
            <Small color={S.fg} style={{ fontSize: 14 }}>{b}</Small>
          </View>
        ))}
      </View>
      <View style={[styles.footRow, { bottom: insets.bottom + 34 }]}>
        {extra || <View />}
        <GoButton scene={S} label="Start" onPress={onStart} />
      </View>
    </Scene>
  );
}

// Rising sun behind the dawn sea (morning glow).
function Sun() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: '52%', marginLeft: -140 }}>
      <Svg width={280} height={280} viewBox="0 0 280 280">
        <Defs>
          <RadialGradient id={`glow${id}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFE8D2" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#FFE8D2" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`sun${id}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFE8D2" />
            <Stop offset="0.55" stopColor="#F7C9A3" />
            <Stop offset="1" stopColor="#FEA77A" />
          </RadialGradient>
        </Defs>
        <Circle cx="140" cy="140" r="140" fill={`url(#glow${id})`} />
        <Circle cx="140" cy="140" r="100" fill={`url(#sun${id})`} />
      </Svg>
    </View>
  );
}

/* ---------- Morning Glow (F24) ---------- */
export function Morning({ navigation }) {
  return (
    <Intro
      scene="dawn"
      sun
      title={['morning ', 'glow.']}
      desc="A few minutes of affirmations to set a calm, kind tone for your day."
      bullets={['A calm, centred start', 'Five affirmations, one at a time', 'A kind intention for your day']}
      onStart={() => navigation.navigate('Affirmations')}
    />
  );
}

// Dawn sky, a rising sun over an apricot sea. One affirmation per page, lowercase.
export function Affirmations({ navigation }) {
  const SCENES = useScenes();
  const s = useStore();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const fade = useState(() => new Animated.Value(1))[0];
  const S = SCENES.dawn;
  // Live affirmations (admin-managed), with the bundled ones as the offline fallback.
  const affs = useContent().affirmations;
  const show = (n) => {
    if (n >= affs.length) return navigation.replace('Complete', { practice: 'morning' });
    Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setI(n);
      Animated.timing(fade, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  };
  // The list can shrink when fresh content arrives; stay on a real item.
  const a = affs[Math.min(i, affs.length - 1)];
  const id = a.id;
  return (
    <Scene scene={S} sea={{ base: 540, amp: 4, freq: 1.2, speed: 0.6, behind: <Sun /> }}>
      <Header scene={S} left={<RoundButton scene={S} label="Close" />} middle={`morning glow · ${Math.min(i, affs.length - 1) + 1} of ${affs.length}`} />
      <Animated.Text style={[styles.aff, { color: S.fg, opacity: fade }]} accessibilityLiveRegion="polite">{a.text.toLowerCase()}</Animated.Text>
      <View style={[styles.footRow, { bottom: insets.bottom + 34 }]}>
        <HeartButton scene={S} on={s.isSaved(id)} onPress={() => s.toggleSaved(id)} />
        <Small color="#6A5348">say it slowly</Small>
        <GoButton scene={S} size={64} bg={COLORS.night} fg={COLORS.moon} label={i >= affs.length - 1 ? 'Finish' : 'Next affirmation'} onPress={() => show(i + 1)} />
      </View>
    </Scene>
  );
}

/* ---------- Evening Unwind ---------- */
export function Evening({ navigation }) {
  const SCENES = useScenes();
  const evenings = useEvenings();
  const S = SCENES.dusk;
  return (
    <Intro
      scene="dusk"
      title={['evening ', 'unwind.']}
      desc="A short practice to reflect, let go and end the day kindly."
      bullets={['Reflect on your day', 'Set down what felt heavy', 'A little gratitude for tomorrow']}
      onStart={() => navigation.navigate('Reflection')}
      extra={evenings.length ? <TextButton title="past evenings" color={S.fg} underline onPress={() => navigation.navigate('EveningNotes')} /> : null}
    />
  );
}

// FR-04: shown inside Evening Unwind as soon as an answer contains crisis words.
function CrisisCard({ navigation }) {
  const s = useStore();
  return (
    <View style={styles.crisis}>
      <Text style={{ fontFamily: FONT.light, fontSize: 20, lineHeight: 24, color: COLORS.moon }}>it sounds like things are really hard right now.</Text>
      <Small color="#C4BBCB" style={{ marginTop: 6, fontSize: 13.5, lineHeight: 19 }}>You don’t have to carry this alone. Talking to someone can help, right now, for free.</Small>
      <View style={{ gap: 8, marginTop: 12 }}>
        {s.helplines.map((h) => (
          <Press key={h.number} haptic onPress={() => Linking.openURL(`tel:${h.number}`)} accessibilityRole="button" accessibilityLabel={`Call ${h.name}, ${h.number}`} style={styles.crisisCall}>
            <Text style={{ fontFamily: FONT.sansSemi, fontSize: 15, color: COLORS.night, flex: 1 }}>{h.name}</Text>
            <Text style={{ fontFamily: FONT.bold, fontSize: 18, color: COLORS.night }}>{h.display || h.number}</Text>
          </Press>
        ))}
        {s.localHelplines.map((h) => (
          <Press key={`${h.state}-${h.number}-${h.name}`} haptic onPress={() => Linking.openURL(`tel:${h.number}`)} accessibilityRole="button" accessibilityLabel={`Call ${h.name}, ${h.number}`} style={styles.crisisCall}>
            <Text style={{ fontFamily: FONT.sansSemi, fontSize: 15, color: COLORS.night, flex: 1 }}>{h.name}</Text>
            <Text style={{ fontFamily: FONT.bold, fontSize: 18, color: COLORS.night }}>{h.display || h.number}</Text>
          </Press>
        ))}
      </View>
      <TextButton title="more ways to get support" color={COLORS.moon} underline onPress={() => navigation.navigate('Support')} />
    </View>
  );
}

export function Reflection({ navigation }) {
  const SCENES = useScenes();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState(REFLECTIONS.map(() => ''));
  const saving = useRef(false);
  const last = i === REFLECTIONS.length - 1;
  const crisis = answers.some(isCrisis);
  const S = SCENES.dusk;
  const finish = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      await saveEvening(REFLECTIONS.map((q, j) => ({ q, a: answers[j] })));
    } catch {
      // still continue even if phone storage fails
    }
    navigation.replace('Complete', { practice: 'evening' });
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Scene scene={S} scroll sea={{ base: 640, amp: 5, freq: 1.4, speed: 0.7 }} bottomInset={110}>
        <Header
          scene={S}
          left={<RoundButton scene={S} icon={i ? 'back' : 'x'} label={i ? 'Previous question' : 'Close'} onPress={() => (i ? setI(i - 1) : navigation.goBack())} />}
          middle={`evening unwind · ${i + 1} of ${REFLECTIONS.length}`}
        />
        <Poster size="d2" color={S.fg} style={{ marginTop: 26 }}>{REFLECTIONS[i].toLowerCase()}</Poster>
        <TextInput
          key={i}
          multiline
          value={answers[i]}
          onChangeText={(t) => setAnswers((a) => a.map((x, j) => (j === i ? t : x)))}
          placeholder="Write a few words, or simply reflect in your mind."
          placeholderTextColor={S.fg2}
          selectionColor={COLORS.apricot}
          accessibilityLabel={REFLECTIONS[i]}
          style={[styles.area, { color: S.fg, borderBottomColor: S.dark ? 'rgba(244,239,230,0.25)' : 'rgba(18,24,38,0.2)' }]}
        />
        <Small color={S.fg2} style={{ marginTop: 10 }}>Saved only on this phone. We can’t see it.</Small>
        {crisis ? <CrisisCard navigation={navigation} /> : null}
      </Scene>
      <View style={[styles.footRow, { bottom: insets.bottom + 30 }]}>
        <Lines total={REFLECTIONS.length} index={i} color={S.fg} fill />
        <GoButton scene={S} label={last ? 'Finish' : 'Next question'} onPress={() => (last ? finish() : setI(i + 1))} />
      </View>
    </KeyboardAvoidingView>
  );
}

const formatEveningDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' }).replace(',', '');

export function EveningNotes() {
  const SCENES = useScenes();
  const evenings = useEvenings();
  const [confirmId, setConfirmId] = useState(null);
  const S = SCENES.dusk;
  const line = S.dark ? 'rgba(244,239,230,0.14)' : 'rgba(18,24,38,0.1)';
  const onDelete = (id) => {
    if (confirmId !== id) return setConfirmId(id);
    setConfirmId(null);
    return deleteEvening(id);
  };
  return (
    <Scene scene={S} scroll sea={{ base: 720, amp: 4, freq: 1.2, speed: 0.6 }}>
      <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} />
      <Poster size="d2" color={S.fg} style={{ marginTop: 16 }}>past <B>evenings</B></Poster>
      {!evenings.length ? (
        <Body color={S.fg2} style={{ marginTop: 18 }}>Nothing here yet. What you write in Evening Unwind is kept here.</Body>
      ) : (
        <View style={{ marginTop: 18 }}>
          {evenings.map((e) => {
            const armed = confirmId === e.id;
            return (
              <View key={e.id} style={[styles.note, { borderTopColor: line }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <Small color={S.fg2} style={{ fontFamily: FONT.sansSemi }}>{formatEveningDate(e.at)}</Small>
                  <TextButton
                    title={armed ? 'tap again to delete' : 'delete'}
                    color={armed ? COLORS.ember : S.fg2}
                    size={13}
                    underline
                    onPress={() => onDelete(e.id)}
                  />
                </View>
                <View style={{ gap: 12, marginTop: 6 }}>
                  {e.answers.map((item, j) => (
                    <View key={`${e.id}-${j}`}>
                      <Small color={S.fg2}>{item.q}</Small>
                      <Body color={S.fg} style={{ marginTop: 2 }}>{item.a}</Body>
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Scene>
  );
}

/* ---------- Breathe (F25) ---------- */
// The tide comes in as you breathe in, holds, and goes out as you breathe out.
// Patterns are the app's own four (box, calm, 4-7-8, sleep); no new timings.
const PAT_LABEL = { box: 'box', calm: 'calm', relax: '4-7-8', sleep: 'sleep' };
const LOW = 640; // sea level at rest (design px)
const HIGH = 250; // sea level at the top of a breath in

export function Breathe({ navigation, route, nav, tab }) {
  const SCENES = useScenes();
  const go = nav || navigation;
  const s = useStore();
  const insets = useSafeAreaInsets();
  const [k, setK] = useState(route?.params?.k || 'box');
  const b = BREATHS.find((x) => x.key === k) || BREATHS[0];
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState(0);
  const [left, setLeft] = useState(b.steps[0][1]);
  const [cycles, setCycles] = useState(0);
  const [level, setLevel] = useState({ base: LOW, ms: 1200 });
  const timers = useRef([]);
  const S = SCENES.night;

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const run = (i) => {
    const [label, secs] = b.steps[i];
    setPhase(i);
    setLeft(secs);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    if (label === 'Inhale') setLevel({ base: HIGH, ms: secs * 1000 });
    if (label === 'Exhale') setLevel({ base: LOW, ms: secs * 1000 });
    for (let n = 1; n < secs; n++) timers.current.push(setTimeout(() => setLeft(secs - n), n * 1000));
    timers.current.push(
      setTimeout(() => {
        const n = (i + 1) % b.steps.length;
        if (n === 0) setCycles((x) => x + 1);
        run(n);
      }, secs * 1000),
    );
  };
  const stop = () => {
    clear();
    setRunning(false);
    setPhase(0);
    setLevel({ base: LOW, ms: 1600 });
  };
  const toggle = () => {
    if (running) stop();
    else {
      setRunning(true);
      run(0);
    }
  };
  useEffect(() => clear, []);
  const pick = (key) => {
    stop();
    setCycles(0);
    setK(key);
  };
  const [label] = b.steps[phase];
  const word = { Inhale: 'in', Exhale: 'out', Hold: 'hold' }[label] || lower(label);
  const navH = tab ? NAV_H + Math.max(insets.bottom, 10) : 0;

  return (
    <Scene scene={S} sea={{ base: level.base, baseMs: level.ms, amp: 5, freq: 1.4, speed: 1, turtle: true, tx: 258, stars: true, face: 'calm' }}>
      <Header
        scene={S}
        left={tab ? <Text style={[styles.mini, { color: S.fg }]}>breathe</Text> : <RoundButton scene={S} label="Close" />}
      />
      <Poster size="d2" color={S.fg} style={{ marginTop: 14 }}>follow <B>the tide.</B></Poster>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
        <Choices scene={S} size={14} gap={18} options={BREATHS.map((x) => [x.key, PAT_LABEL[x.key] || x.key])} value={k} onChange={pick} />
        <HeartButton scene={S} size={40} on={s.isSaved(b.key)} onPress={() => s.toggleSaved(b.key)} />
      </View>

      <View pointerEvents="none" style={styles.bw} accessibilityLiveRegion="polite">
        {running ? (
          <>
            <Text style={[styles.bwB, { color: S.fg }]}>{word}</Text>
            <Text style={[styles.bwS, { color: S.fg }]}>{left}</Text>
          </>
        ) : (
          <>
            <Text style={[styles.bwB, { fontSize: 40, lineHeight: 44, color: S.fg }]}>ready?</Text>
            <Text style={[styles.bwS, { fontSize: 16, color: S.fg }]}>{`${b.steps.map((x) => x[1]).join('·')} · in as the water rises`}</Text>
          </>
        )}
      </View>

      <View style={[styles.bstart, { bottom: navH + 28 }]}>
        <GoButton scene={S} icon={running ? 'pause' : 'play'} label={running ? 'Stop' : 'Start'} onPress={toggle} />
        {cycles >= 2 ? (
          <TextButton
            title="i feel calmer, finish"
            color={S.fg}
            underline
            onPress={() => {
              stop();
              go.navigate('Complete', { practice: 'breathe', ref: b.key });
            }}
          />
        ) : (
          <Small color={S.fg} style={{ marginTop: 10, minHeight: 20 }}>{cycles ? `${cycles} ${cycles === 1 ? 'breath' : 'breaths'} so far` : ' '}</Small>
        )}
      </View>
    </Scene>
  );
}

// Older links open a pattern directly.
export function BreatheSession(props) {
  return <Breathe {...props} />;
}

/* ---------- Tiny Resets ---------- */
export function TinyResets() {
  const SCENES = useScenes();
  const [done, setDone] = useState([]);
  const S = SCENES.mist;
  return (
    <Scene scene={S} scroll sea={{ base: 730, amp: 3, freq: 1.3, speed: 0.6 }}>
      <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} />
      <Poster size="d2" color={S.fg} style={{ marginTop: 16 }}>small things, <B>big relief.</B></Poster>
      <Small color={S.fg2} style={{ marginTop: 8, marginBottom: 18, fontSize: 13.5 }}>Pick one. Tap it when you’re done. No pressure to do them all.</Small>
      {TINY_RESETS.map((t, i) => {
        const on = done.includes(t.title);
        return (
          <Row
            key={t.title}
            scene={S}
            title={lower(t.title)}
            sub={`about ${t.mins} min`}
            titleStyle={on ? { textDecorationLine: 'line-through', color: S.fg2 } : null}
            label={`${t.title}${on ? ', done' : ''}`}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setDone((d) => (on ? d.filter((x) => x !== t.title) : [...d, t.title]));
            }}
            right={<Squig amp={on ? 1 : 3 + i * 2} color={on ? COLORS.ember : S.fg2} w={34} h={20} f={1.5} />}
          />
        );
      })}
      {done.length ? <Small color={S.fg} style={{ marginTop: 14, fontSize: 14 }}>{`${done.length} done. That’s real care for yourself.`}</Small> : null}
    </Scene>
  );
}

const styles = StyleSheet.create({
  footRow: { position: 'absolute', left: PAD, right: PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  aff: { marginTop: 40, fontFamily: FONT.light, fontSize: 42, lineHeight: 54, letterSpacing: -1.9, minHeight: 180 },
  crisis: { marginTop: 16, padding: 16, borderRadius: 16, backgroundColor: 'rgba(14,22,38,0.86)' },
  crisisCall: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 48, borderRadius: 24, backgroundColor: COLORS.moon },
  area: { marginTop: 18, minHeight: 120, fontFamily: FONT.sans, fontSize: 16, lineHeight: 23, color: COLORS.moon, borderBottomWidth: 1, borderBottomColor: 'rgba(244,239,230,0.25)', paddingVertical: 10, textAlignVertical: 'top' },
  note: { paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
  mini: { fontFamily: FONT.bold, fontSize: 19, letterSpacing: -0.6, color: COLORS.moon },
  bw: { position: 'absolute', left: 0, right: 0, top: '32%', alignItems: 'center' },
  bwB: { fontFamily: FONT.light, fontSize: 64, lineHeight: 70, letterSpacing: -2.4, paddingHorizontal: 6, color: COLORS.moon },
  bwS: { fontFamily: FONT.light, fontSize: 30, color: COLORS.moon, opacity: 0.85, fontVariant: ['tabular-nums'] },
  // Keep the control on the left so it never overlaps Soothe swimming on the right (tx 258).
  bstart: { position: 'absolute', left: PAD, alignItems: 'flex-start' },
});

