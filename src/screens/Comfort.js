import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Turtle from '../components/Turtle';
import Press from '../components/Press';
import { Badge, Button, Card, H, IconButton, Meta, P, Page, Steps, TopBar } from '../components/ui';
import VoicePlayer from '../components/VoicePlayer';
import { useStore } from '../store';
import { radius, shadow, type, useTheme } from '../theme';
import { FEELINGS } from '../content';

const byKey = (k) => FEELINGS.find((f) => f.key === k);
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function ComfortMe({ navigation }) {
  const { c } = useTheme();
  return (
    <Page>
      <TopBar title="Comfort Me" />
      <View style={{ alignItems: 'center', marginTop: 4 }}><Turtle size={120} /></View>
      <H size="largeTitle" style={{ marginTop: 14 }}>How are you feeling right now?</H>
      <P style={{ marginTop: 8, marginBottom: 22 }}>Choose the feeling that’s closest to you. I’ll guide you through a reset.</P>
      {FEELINGS.map((f) => (
        <Press key={f.key} haptic scaleTo={0.98} onPress={() => navigation.navigate('FeelingIntro', { k: f.key })} style={[styles.feeling, { backgroundColor: c.card }, { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}>
          <Badge icon={f.icon} tint={f.tint} size={46} />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>{f.label}</Text>
            <Text style={[type.footnote, { color: c.secondary }]}>{f.line}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.tertiary} />
        </Press>
      ))}
    </Page>
  );
}

export function FeelingIntro({ navigation, route }) {
  const f = byKey(route.params.k);
  const { c } = useTheme();
  return (
    <Page scroll={false} footer={<Button title="Start My Reset" onPress={() => navigation.navigate('ChooseMode', { k: f.key })} />}>
      <TopBar right={<View style={[styles.chip, { backgroundColor: c.tints[f.tint].bg }]}><Ionicons name={f.icon} size={14} color={c.tints[f.tint].fg} /><Text style={[type.footnote, { color: c.tints[f.tint].fg, fontWeight: '700' }]}>{f.label}</Text></View>} />
      <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 60 }}>
        <View style={{ alignItems: 'center' }}><Turtle size={160} /></View>
        <H size="largeTitle" style={{ marginTop: 18 }}>{f.title}</H>
        <P style={{ marginTop: 10, marginBottom: 24 }}>{f.intro}</P>
        <Meta items={[['time-outline', '~ 10 minutes'], ['headset-outline', 'Guided support']]} />
      </View>
    </Page>
  );
}

export function ChooseMode({ navigation, route }) {
  const f = byKey(route.params.k);
  const { c } = useTheme();
  const s = useStore();
  const [mode, setMode] = useState(s.mode);
  const opts = [
    ['audio', 'headset-outline', 'Audio Journey', '10 minutes · Recommended', 'A single, uninterrupted guided experience. Just press play, relax and follow along.'],
    ['steps', 'layers-outline', 'Step-by-Step', '5 simple steps', 'Go at your own pace with short, focused activities.'],
  ];
  return (
    <Page footer={<Button title="Continue" onPress={() => navigation.navigate(mode === 'audio' ? 'AudioJourney' : 'StepJourney', { k: f.key })} />}>
      <TopBar title="Choose Your Experience" />
      <P style={{ marginTop: 6, marginBottom: 24 }}>How would you like to do your {f.reset} today?</P>
      {opts.map(([k, icon, t, meta, d]) => {
        const on = mode === k;
        return (
          <Press key={k} haptic scaleTo={0.98} onPress={() => setMode(k)} style={[styles.mode, { backgroundColor: on ? c.accentSoft : c.card, borderColor: on ? c.accent : c.separator }]}>
            <View style={styles.modeTop}>
              <Badge icon={icon} tint="lilac" size={48} />
              <View style={{ flex: 1 }}>
                <Text style={[type.title3, { color: c.text }]}>{t}</Text>
                <Text style={[type.footnote, { color: c.accent, fontWeight: '600' }]}>{meta}</Text>
              </View>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={24} color={on ? c.accent : c.tertiary} />
            </View>
            <Text style={[type.subhead, { color: c.secondary, marginTop: 12 }]}>{d}</Text>
          </Press>
        );
      })}
      <Card tint="lilac" style={{ marginTop: 8, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Ionicons name="information-circle-outline" size={22} color={c.accent} />
        <Text style={[type.footnote, { color: c.secondary, flex: 1 }]}>Both are the same reset. Audio flows on its own; Step-by-Step lets you pause between parts.</Text>
      </Card>
    </Page>
  );
}

export function AudioJourney({ navigation, route }) {
  const f = byKey(route.params.k);
  const { c } = useTheme();
  const s = useStore();
  const [playing, setPlaying] = useState(false);
  const voice = s.voice === 'male' ? 'male' : 'female';

  return (
    <Page>
      <TopBar
        title="Audio Journey"
        right={<IconButton icon={s.isSaved(f.key) ? 'heart' : 'heart-outline'} tone="accent" size={38} label="Save journey" onPress={() => s.toggleSaved(f.key)} />}
      />
      <H size="title" style={{ marginTop: 4 }}>{f.reset}</H>
      <P style={{ marginTop: 4, marginBottom: 18 }}>
        {playing ? 'Listen, breathe and follow along.' : `Guided by a ${voice} voice. Press play when you are ready.`}
      </P>
      <VoicePlayer voice={voice} onPlayingChange={setPlaying} onFinish={() => navigation.replace('Complete', { k: f.key })} />
      <Text style={[type.caption, { color: c.tertiary, textAlign: 'center', marginTop: 14 }]}>
        Demo narration. The full 10 minute recordings will replace it.
      </Text>
      <Button variant="text" title="Finish session" onPress={() => navigation.replace('Complete', { k: f.key })} style={{ marginTop: 4 }} />
    </Page>
  );
}

export function StepJourney({ navigation, route }) {
  const f = byKey(route.params.k);
  const { c } = useTheme();
  const [i, setI] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const st = f.steps[i];
  const last = i === f.steps.length - 1;

  const go = () => {
    if (last) return navigation.replace('Complete', { k: f.key });
    Animated.timing(fade, { toValue: 0, duration: 140, useNativeDriver: true }).start(() => {
      setI(i + 1);
      Animated.timing(fade, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  };

  return (
    <Page scroll={false} footer={<Button title={last ? 'Finish Reset' : 'Continue'} icon={last ? 'checkmark' : 'arrow-forward'} onPress={go} />}>
      <TopBar title={f.reset} sub={`Step ${i + 1} of ${f.steps.length}`} />
      <Steps total={f.steps.length} index={i} style={{ marginHorizontal: 30, marginTop: 4 }} />
      <Animated.View style={{ flex: 1, justifyContent: 'center', paddingBottom: 70, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
        <View style={{ alignItems: 'center' }}>
          {i === 0 ? (
            <Turtle size={140} />
          ) : (
            <View style={[styles.stepArt, { backgroundColor: c.tints[f.tint].bg }]}>
              <Ionicons name={st.icon} size={72} color={c.tints[f.tint].fg} />
            </View>
          )}
        </View>
        <H size="largeTitle" style={{ marginTop: 22 }}>{st.title}</H>
        <P style={{ marginTop: 10, paddingHorizontal: 6 }}>{st.body}</P>
        <View style={[styles.chip, { alignSelf: 'center', marginTop: 18, backgroundColor: c.card }]}>
          <Ionicons name="time-outline" size={14} color={c.secondary} />
          <Text style={[type.footnote, { color: c.secondary }]}>~ {st.mins} {st.mins === 1 ? 'minute' : 'minutes'}</Text>
        </View>
      </Animated.View>
    </Page>
  );
}

export function Complete({ navigation, route }) {
  const f = route.params.k ? byKey(route.params.k) : null;
  const { c } = useTheme();
  const s = useStore();
  const [felt, setFelt] = useState(null);
  useEffect(() => { s.completeSession(); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }, []);
  const opts = [['happy-outline', 'Better'], ['remove-circle-outline', 'A little calmer'], ['sad-outline', 'Still struggling']];
  return (
    <Page hills footer={<Button title="Return to Home" onPress={() => navigation.popToTop()} />}>
      <TopBar back={false} />
      <View style={{ alignItems: 'center' }}><Turtle size={150} /></View>
      <H size="largeTitle" style={{ marginTop: 14 }}>You did it!</H>
      <P style={{ marginTop: 8 }}>You gave yourself a few precious minutes to pause, release and reset.</P>
      <Card style={{ marginTop: 22 }}>
        <Text style={[type.headline, { color: c.text, textAlign: 'center' }]}>How are you feeling now?</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          {opts.map(([icon, label], i) => {
            const on = felt === i;
            return (
              <Press key={label} haptic scaleTo={0.94} onPress={() => setFelt(i)} style={[styles.felt, { backgroundColor: on ? c.accentSoft : c.bg, borderColor: on ? c.accent : c.separator }]}>
                <Ionicons name={icon} size={28} color={on ? c.accent : c.secondary} />
                <Text style={[type.caption, { color: c.text, textAlign: 'center', marginTop: 4, fontWeight: '600' }]}>{label}</Text>
              </Press>
            );
          })}
        </View>
      </Card>
      {felt === 2 ? (
        <Card onPress={() => navigation.navigate('Support')} tint="rose" style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Ionicons name="call" size={22} color={c.tints.rose.fg} />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>That’s okay. Let’s get you support.</Text>
            <Text style={[type.footnote, { color: c.secondary }]}>Talk to someone now, free and confidential.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.tertiary} />
        </Card>
      ) : null}
      {f ? (
        <Card tint="mint" style={{ marginTop: 12, flexDirection: 'row', gap: 12 }}>
          <Ionicons name="leaf" size={22} color={c.tints.mint.fg} />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>One Tiny Reset</Text>
            <Text style={[type.subhead, { color: c.secondary, marginTop: 2 }]}>{f.tiny}</Text>
          </View>
        </Card>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  feeling: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: radius.md, marginBottom: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 30, borderRadius: radius.pill },
  mode: { padding: 18, borderRadius: radius.lg, borderWidth: 1.5, marginBottom: 12 },
  modeTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  halo: { position: 'absolute', width: 240, height: 240, borderRadius: 120 },
  track: { height: 6, borderRadius: 3, justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
  knob: { position: 'absolute', width: 18, height: 18, borderRadius: 9, marginLeft: -9, borderWidth: 3 },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 44, marginTop: 18 },
  play: { width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center' },
  stepArt: { width: 180, height: 180, borderRadius: 90, alignItems: 'center', justifyContent: 'center' },
  felt: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.md, borderWidth: 1.5 },
});
