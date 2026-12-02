import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, StyleSheet, Text, TextInput, View, KeyboardAvoidingView, Platform } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Turtle from '../components/Turtle';
import Press from '../components/Press';
import { Badge, Button, Card, Group, H, ListRow, Meta, P, Page, Steps, TopBar } from '../components/ui';
import { useStore } from '../store';
import { radius, shadow, type, useTheme } from '../theme';
import { AFFIRMATIONS, BREATHS, REFLECTIONS, TINY_RESETS, isCrisis } from '../content';

/* ---------- Intro used by Morning Glow and Evening Unwind ---------- */
function Intro({ title, icon, tint, desc, bullets, onStart }) {
  const { c } = useTheme();
  return (
    <Page footer={<Button title="Start" icon="play" onPress={onStart} />}>
      <TopBar title={title} />
      <View style={[styles.scene, { backgroundColor: c.tints[tint].bg }]}>
        <Ionicons name={icon} size={46} color={c.tints[tint].fg} style={styles.sceneIcon} />
        <Turtle size={150} />
      </View>
      <H size="largeTitle" style={{ marginTop: 18 }}>{title}</H>
      <P style={{ marginTop: 8, marginBottom: 20 }}>{desc}</P>
      <Meta items={[['time-outline', '~ 5 minutes'], ['headset-outline', 'Audio guided']]} />
      <Card style={{ marginTop: 14 }}>
        <Text style={[type.headline, { color: c.text, marginBottom: 10 }]}>What you’ll experience</Text>
        {bullets.map((b) => (
          <View key={b} style={styles.bullet}>
            <Ionicons name="checkmark-circle" size={20} color={c.accent} />
            <Text style={[type.subhead, { color: c.secondary, flex: 1 }]}>{b}</Text>
          </View>
        ))}
      </Card>
    </Page>
  );
}

/* ---------- Morning Glow ---------- */
export function Morning({ navigation }) {
  return (
    <Intro
      title="Morning Glow"
      icon="sunny"
      tint="sun"
      desc="A few minutes of positive affirmations to set a calm, confident and happy tone for your day."
      bullets={['Calm and centred start', 'Positive affirmations', 'A clear and kind intention for your day']}
      onStart={() => navigation.navigate('Affirmations')}
    />
  );
}

function Wave({ playing }) {
  const { c } = useTheme();
  const bars = useRef(Array.from({ length: 21 }, () => new Animated.Value(0.3))).current;
  useEffect(() => {
    if (!playing) {
      bars.forEach((b) => Animated.timing(b, { toValue: 0.3, duration: 300, useNativeDriver: true }).start());
      return;
    }
    const loops = bars.map((b, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(b, { toValue: 0.4 + ((i * 37) % 60) / 100, duration: 380 + ((i * 53) % 300), easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(b, { toValue: 0.25, duration: 380 + ((i * 29) % 300), easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [playing]);
  return (
    <View style={styles.wave}>
      {bars.map((b, i) => (
        <Animated.View key={i} style={[styles.bar, { backgroundColor: c.accent, opacity: 0.35 + (1 - Math.abs(i - 10) / 10) * 0.65, transform: [{ scaleY: b }] }]} />
      ))}
    </View>
  );
}

export function Affirmations({ navigation }) {
  const { c } = useTheme();
  const s = useStore();
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const fade = useRef(new Animated.Value(1)).current;

  const show = (n) => {
    if (n >= AFFIRMATIONS.length) return navigation.replace('Complete', {});
    if (n < 0) return;
    Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setI(n);
      Animated.timing(fade, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  };

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => show(i + 1), 7000);
    return () => clearTimeout(id);
  }, [playing, i]);

  const id = `aff-${i}`;
  return (
    <Page scroll={false}>
      <TopBar
        title="Morning Affirmation"
        sub={`${i + 1} of ${AFFIRMATIONS.length}`}
        right={<Press haptic onPress={() => s.toggleSaved(id)}><Ionicons name={s.isSaved(id) ? 'heart' : 'heart-outline'} size={26} color={c.accent} /></Press>}
      />
      <Steps total={AFFIRMATIONS.length} index={i} style={{ marginHorizontal: 30, marginTop: 4 }} />
      <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 110 }}>
        <View style={{ alignItems: 'center' }}><Turtle size={120} animate={playing} /></View>
        <Card style={{ marginTop: 18, paddingVertical: 30 }}>
          <Animated.Text style={[styles.quote, { color: c.text, opacity: fade }]}>{AFFIRMATIONS[i]}</Animated.Text>
        </Card>
        <P style={[type.footnote, { marginTop: 10 }]}>Say it slowly, out loud or in your mind.</P>
        <Wave playing={playing} />
        <View style={styles.controls}>
          <Press haptic scaleTo={0.88} onPress={() => show(i - 1)} accessibilityLabel="Previous"><Ionicons name="play-skip-back-outline" size={28} color={c.text} /></Press>
          <Press scaleTo={0.92} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setPlaying((p) => !p); }} style={[styles.play, { backgroundColor: c.accent }, { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}>
            <Ionicons name={playing ? 'pause' : 'play'} size={30} color={c.onAccent} style={!playing && { marginLeft: 3 }} />
          </Press>
          <Press haptic scaleTo={0.88} onPress={() => show(i + 1)} accessibilityLabel="Next"><Ionicons name="play-skip-forward-outline" size={28} color={c.text} /></Press>
        </View>
      </View>
    </Page>
  );
}

/* ---------- Evening Unwind ---------- */
export function Evening({ navigation }) {
  return (
    <Intro
      title="Evening Unwind"
      icon="moon"
      tint="lilac"
      desc="A short, soothing practice to reflect, let go and end your day with calm and gratitude."
      bullets={['Reflect on your day', 'Release what felt heavy', 'Gratitude and a positive mindset for tomorrow']}
      onStart={() => navigation.navigate('Reflection')}
    />
  );
}

// FR-04: shown inside Evening Unwind as soon as an answer contains crisis words.
function CrisisCard({ navigation }) {
  const { c } = useTheme();
  const s = useStore();
  return (
    <Card tint="rose" style={{ marginTop: 16 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Ionicons name="heart" size={22} color={c.danger} />
        <Text style={[type.headline, { color: c.text, flex: 1 }]}>It sounds like things are really hard right now.</Text>
      </View>
      <Text style={[type.subhead, { color: c.secondary, marginTop: 6 }]}>You don’t have to carry this alone. Talking to someone can help, right now, for free.</Text>
      <View style={{ gap: 8, marginTop: 12 }}>
        {s.helplines.map((h) => (
          <Press key={h.number} haptic onPress={() => Linking.openURL(`tel:${h.number}`)} accessibilityRole="button" accessibilityLabel={`Call ${h.name}`} style={[styles.crisisCall, { backgroundColor: c.card }]}>
            <Ionicons name="call" size={18} color={c.danger} />
            <Text style={[type.headline, { color: c.text, flex: 1 }]}>{h.name}</Text>
            <Text style={[type.headline, { color: c.danger }]}>{h.display || h.number}</Text>
          </Press>
        ))}
      </View>
      <Button variant="text" title="More ways to get support" onPress={() => navigation.navigate('Support')} style={{ marginTop: 4 }} />
    </Card>
  );
}

export function Reflection({ navigation }) {
  const { c } = useTheme();
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState(REFLECTIONS.map(() => ''));
  const last = i === REFLECTIONS.length - 1;
  const crisis = answers.some(isCrisis);
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page footer={<Button title={last ? 'Finish' : 'Continue'} icon={last ? 'checkmark' : 'arrow-forward'} onPress={() => (last ? navigation.replace('Complete', {}) : setI(i + 1))} />}>
        <TopBar title="Night Reflection" sub={`${i + 1} of ${REFLECTIONS.length}`} onBack={() => (i ? setI(i - 1) : navigation.goBack())} />
        <Steps total={REFLECTIONS.length} index={i} style={{ marginHorizontal: 30, marginTop: 4, marginBottom: 18 }} />
        <View style={[styles.scene, { backgroundColor: c.tints.lilac.bg, height: 170 }]}>
          <Ionicons name="moon" size={36} color={c.tints.lilac.fg} style={styles.sceneIcon} />
          <Ionicons name="star" size={14} color={c.tints.lilac.fg} style={{ position: 'absolute', left: 30, top: 34, opacity: 0.6 }} />
          <Ionicons name="star" size={10} color={c.tints.lilac.fg} style={{ position: 'absolute', left: 70, top: 20, opacity: 0.5 }} />
          <Turtle size={120} />
        </View>
        <Card style={{ marginTop: 16 }}>
          <Text style={[styles.prompt, { color: c.text }]}>{REFLECTIONS[i]}</Text>
          <TextInput
            key={i}
            multiline
            value={answers[i]}
            onChangeText={(t) => setAnswers((a) => a.map((x, j) => (j === i ? t : x)))}
            placeholder="Write a few words, or simply reflect in your mind."
            placeholderTextColor={c.tertiary}
            selectionColor={c.accent}
            style={[type.body, styles.area, { color: c.text, backgroundColor: c.bg, borderColor: c.separator }]}
          />
        </Card>
        {crisis ? <CrisisCard navigation={navigation} /> : null}
        <View style={{ alignItems: 'center', marginTop: 16 }}>
          <Press haptic scaleTo={0.92} style={[styles.mic, { backgroundColor: c.accentSoft }]} accessibilityLabel="Speak">
            <Ionicons name="mic-outline" size={30} color={c.accent} />
          </Press>
          <Text style={[type.footnote, { color: c.secondary, marginTop: 8 }]}>You can speak, or simply reflect in your mind.</Text>
        </View>
      </Page>
    </KeyboardAvoidingView>
  );
}

/* ---------- Breathe ---------- */
export function Breathe({ navigation }) {
  const { c } = useTheme();
  return (
    <Page>
      <TopBar title="Breathe" />
      <View style={[styles.scene, { backgroundColor: c.tints.mint.bg }]}>
        <Ionicons name="leaf" size={34} color={c.tints.mint.fg} style={styles.sceneIcon} />
        <Turtle size={150} />
      </View>
      <H size="largeTitle" style={{ marginTop: 18 }}>Take a Breath</H>
      <P style={{ marginTop: 8, marginBottom: 22 }}>Simple, guided breathing exercises to help you relax, reset and feel calmer.</P>
      <Group>
        {BREATHS.map((b, i) => (
          <ListRow
            key={b.key}
            icon={b.icon}
            tint={b.tint}
            title={b.name}
            sub={`${b.desc} · ${b.steps.map((x) => x[1]).join('-')}`}
            last={i === BREATHS.length - 1}
            onPress={() => navigation.navigate('BreatheSession', { k: b.key })}
          />
        ))}
      </Group>
    </Page>
  );
}

const MIN = 0.6;
export function BreatheSession({ navigation, route }) {
  const b = BREATHS.find((x) => x.key === route.params.k);
  const { c } = useTheme();
  const s = useStore();
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState(0);
  const [left, setLeft] = useState(b.steps[0][1]);
  const [cycles, setCycles] = useState(0);
  const scale = useRef(new Animated.Value(MIN)).current;
  const timers = useRef([]);

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  const run = (i) => {
    const [label, secs] = b.steps[i];
    setPhase(i);
    setLeft(secs);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    const target = label === 'Inhale' ? 1 : label === 'Exhale' ? MIN : null;
    if (target !== null) Animated.timing(scale, { toValue: target, duration: secs * 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start();
    for (let k = 1; k < secs; k++) timers.current.push(setTimeout(() => setLeft(secs - k), k * 1000));
    timers.current.push(setTimeout(() => {
      const n = (i + 1) % b.steps.length;
      if (n === 0) setCycles((x) => x + 1);
      run(n);
    }, secs * 1000));
  };

  const toggle = () => {
    if (running) {
      clear();
      scale.stopAnimation();
      setRunning(false);
    } else {
      setRunning(true);
      run(phase);
    }
  };

  useEffect(() => clear, []);
  const [label, secs, hint] = b.steps[phase];

  return (
    <Page scroll={false}>
      <TopBar
        title={b.name}
        right={<Press haptic onPress={() => s.toggleSaved(b.key)}><Ionicons name={s.isSaved(b.key) ? 'heart' : 'heart-outline'} size={26} color={c.accent} /></Press>}
      />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 }}>
        <View style={styles.stage}>
          <Animated.View style={[styles.circle, { backgroundColor: c.accentSoft, transform: [{ scale }] }]} />
          <Animated.View style={[styles.circle, styles.ring, { borderColor: c.accent, transform: [{ scale: scale.interpolate({ inputRange: [MIN, 1], outputRange: [MIN * 1.12, 1.12] }) }] }]} />
          <Text style={[styles.count, { color: c.accent }]}>{running ? left : secs}</Text>
          <Text style={[type.footnote, { color: c.secondary }]}>of {secs}</Text>
        </View>
        <H size="largeTitle" style={{ marginTop: 34 }}>{running ? label : 'Ready?'}</H>
        <P style={{ marginTop: 6 }}>{running ? hint : `Follow the circle. ${b.steps.map((x) => `${x[0]} ${x[1]}`).join(' · ')}`}</P>
        <Text style={[type.footnote, { color: c.tertiary, marginTop: 10 }]}>{cycles ? `${cycles} ${cycles === 1 ? 'cycle' : 'cycles'} complete` : ' '}</Text>
        <View style={[styles.controls, { marginTop: 22 }]}>
          <Press scaleTo={0.92} onPress={toggle} style={[styles.play, { backgroundColor: c.accent }, { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }]} accessibilityLabel={running ? 'Pause' : 'Start'}>
            <Ionicons name={running ? 'pause' : 'play'} size={30} color={c.onAccent} style={!running && { marginLeft: 3 }} />
          </Press>
        </View>
        {cycles >= 2 ? <Button variant="text" title="I feel calmer, finish" onPress={() => { clear(); navigation.replace('Complete', {}); }} /> : null}
      </View>
    </Page>
  );
}

/* ---------- Tiny Resets ---------- */
export function TinyResets() {
  const { c } = useTheme();
  const [done, setDone] = useState([]);
  return (
    <Page>
      <TopBar title="Tiny Resets" />
      <H size="largeTitle" style={{ marginTop: 6 }}>Small things, big relief</H>
      <P style={{ marginTop: 8, marginBottom: 22 }}>Pick one. Tap it when you’re done. No pressure to do them all.</P>
      {TINY_RESETS.map((t) => {
        const on = done.includes(t.title);
        return (
          <Press
            key={t.title}
            scaleTo={0.98}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setDone((d) => (on ? d.filter((x) => x !== t.title) : [...d, t.title])); }}
            style={[styles.reset, { backgroundColor: c.card }, { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}
          >
            <Badge icon={t.icon} tint={t.tint} />
            <View style={{ flex: 1 }}>
              <Text style={[type.headline, { color: on ? c.secondary : c.text, textDecorationLine: on ? 'line-through' : 'none' }]}>{t.title}</Text>
              <Text style={[type.footnote, { color: c.secondary }]}>~ {t.mins} min</Text>
            </View>
            <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={on ? c.accent : c.tertiary} />
          </Press>
        );
      })}
      {done.length ? <P style={{ marginTop: 10, color: c.accent }}>{done.length} done. That’s real care for yourself.</P> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  crisisCall: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, height: 48, borderRadius: radius.md },
  scene: { height: 200, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 18, overflow: 'hidden' },
  sceneIcon: { position: 'absolute', top: 22, right: 30 },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  quote: { fontSize: 26, lineHeight: 34, fontWeight: '600', fontStyle: 'italic', textAlign: 'center', letterSpacing: -0.3 },
  wave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 44, marginTop: 18 },
  bar: { width: 4, height: 40, borderRadius: 2 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 44, marginTop: 14 },
  play: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  prompt: { fontSize: 22, lineHeight: 29, fontWeight: '600', fontStyle: 'italic', textAlign: 'center' },
  area: { marginTop: 14, minHeight: 110, borderRadius: radius.md, borderWidth: 1, padding: 14, textAlignVertical: 'top' },
  mic: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  stage: { width: 260, height: 260, alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute', width: 240, height: 240, borderRadius: 120 },
  ring: { backgroundColor: 'transparent', borderWidth: 1.5, opacity: 0.6 },
  count: { fontSize: 72, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -2 },
  reset: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: radius.md, marginBottom: 10 },
});
