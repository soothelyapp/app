import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Sea from '../components/Sea';
import { B, Body, GoButton, Header, Lines, PAD, Pill, PickList, Poster, RoundButton, Small, TextButton } from '../components/v11';
import OnboardingAccount from './OnboardingAccount';
import { useStore } from '../store';
import { COLORS, FONT, useScenes } from '../theme';
import { useOptions } from '../live';
import { ensureNotifications, notificationsBlocked, notifyNow } from '../notify';

// F2 to F7: three welcome pages (night, dusk, dawn), the 18+ gate (F4, BR-02), then the
// optional questions. Look only changed in v1.1; flow and saved answers are the same.
const INTRO = [
  { scene: 'dusk', title: ['some days the water ', 'gets rough.'], body: 'Soothely helps you settle it, one small step at a time. No searching, no pressure.', amp: 16, tx: 120, face: 'worried' },
  { scene: 'dawn', title: ['tell soothe what it’s ', 'like in there.'], body: 'Pick a feeling. Soothe guides you through five small steps. Stop whenever you like.', amp: 8, tx: 200, face: 'calm' },
  { scene: 'night', title: ['and if it’s too much, ', 'there’s a lighthouse.'], body: 'Real people, free, any time of day or night.', amp: 5, tx: 250, stars: true, helplines: true, face: 'open' },
];

const TONES = [
  ['gentle', 'gentle and supportive', 'Calm, warm and reassuring'],
  ['direct', 'direct and practical', 'Straightforward and action-focused'],
  ['balance', 'a bit of both', 'A mix of comfort and clear steps'],
];

// Step ids in order. 'adult' is the F4 18+ gate (asks the age band): no skip, and every later
// skip comes after it. The colour picker is hidden in v1.1 (only night is designed).
const FLOW = ['intro', 'adult', 'account', 'personalise', 'name', 'gender', 'goal', 'tone', 'voice', 'notify', 'support', 'done'];
const QUESTIONS = FLOW.slice(FLOW.indexOf('name'), -1);

export default function Onboarding({ onDone }) {
  const SCENES = useScenes();
  const s = useStore();
  // Bundled keys and icons, with any labels the admin renamed (GET /v1/config).
  const { AGES, GENDERS, GOALS } = useOptions();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [i, setI] = useState(0);
  const [page, setPage] = useState(0);
  const fade = useState(() => new Animated.Value(1))[0];
  const busy = useRef(false);
  const pickedAge = useRef(null);
  const step = FLOW[i];

  // Every change of step or welcome page: the words and buttons dip out, the step changes
  // (its sea cross-fades underneath, see Crossfade), then the new words rise in.
  const swap = (apply) => {
    if (busy.current) return;
    busy.current = true;
    Animated.timing(fade, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      busy.current = false;
      apply();
    });
  };
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [i, page, fade]);
  const go = (n) => swap(() => setI(n));
  const next = () => go(i + 1);
  const to = (id) => go(FLOW.indexOf(id));
  const finish = (target) => {
    s.completeOnboarding();
    onDone(target);
  };
  // Use the returned data directly (s is stale right after sign-in).
  const handleSignedIn = (data) => {
    const p = data?.profile;
    if (!p?.ageRange && pickedAge.current) s.setAge(pickedAge.current);
    if (p?.onboardingCompleted) {
      if (!p.adultConfirmed) s.confirmAdult();
      onDone(null);
      return;
    }
    to('personalise');
  };
  const pad = { paddingTop: insets.top + 8, paddingHorizontal: PAD };
  const anim = { flex: 1, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] };

  // Scale the sea's height in Sea's 780-frame so tall phones don't open a wide empty sky
  // gap while ~780–800 dp screens keep their original proportions.
  const toBase = (y) => Math.round((y / Math.max(1, height)) * 780);
  const heroBase = toBase(Math.min(height * 0.692, 540 + Math.max(0, height - 780) * 0.12));
  // Keep the question/age wave well above the tallest footer (notify / adult) so footer
  // text always sits cleanly on solid water rather than across the wave crest.
  const qBase = toBase(Math.min(height - (insets.bottom + 178), height * 0.72));

  // The sea behind each step. Steps that share a sea share a key, so it keeps rolling;
  // a new key cross-fades over the old one.
  const seaKey = step === 'intro' ? `intro-${page}` : step === 'done' ? 'done' : step === 'personalise' ? 'personalise' : 'mist';
  const renderSea = (k) => {
    if (k.startsWith('intro-')) {
      const p = INTRO[Number(k.slice(6))];
      return <Sea scene={SCENES[p.scene]} base={heroBase} amp={p.amp} freq={1.6} speed={1.2} turtle tx={p.tx} stars={p.stars} face={p.face} />;
    }
    if (k === 'done') return <Sea scene={SCENES.mist} base={heroBase} amp={3} freq={1.4} speed={0.8} turtle tx={250} face="happy" />;
    if (k === 'personalise') return <Sea scene={SCENES.mist} base={heroBase} amp={3} freq={1.4} speed={0.8} />;
    return <Sea scene={SCENES.mist} base={qBase} amp={4} freq={1.4} speed={0.8} />;
  };
  const frame = (S, content) => (
    <View style={{ flex: 1, backgroundColor: S.sky0 }}>
      <StatusBar style={S.dark ? 'light' : 'dark'} />
      <Crossfade id={seaKey} render={renderSea} />
      <Animated.View style={anim}>{content}</Animated.View>
    </View>
  );

  // ---------- Welcome: three pages ----------
  if (step === 'intro') {
    const p = INTRO[page];
    const S = SCENES[p.scene];
    const nextPage = () => (page < INTRO.length - 1 ? swap(() => setPage(page + 1)) : next());
    return frame(
      S,
      <>
        <View style={[{ flex: 1 }, pad]}>
          <Header
            scene={S}
            left={<Small color={S.fg2} style={{ fontFamily: FONT.sansMedium, fontSize: 13 }}>{`${page + 1} of ${INTRO.length}`}</Small>}
            right={page < INTRO.length - 1 ? <TextButton title="skip" color={S.fg} onPress={next} label="Skip the welcome" /> : <View />}
            help={false}
          />
          <Poster color={S.fg} style={{ marginTop: 28 }}>{p.title[0]}<B>{p.title[1]}</B></Poster>
          <Body color={S.fg2} style={{ marginTop: 16, maxWidth: 360 }}>{p.body}</Body>
          {p.helplines ? (
            <View style={{ flexDirection: 'row', gap: 26, marginTop: 22 }}>
              {s.helplines.slice(0, 2).map((h) => (
                <View key={h.number}>
                  <Text style={{ fontFamily: FONT.bold, fontSize: 34, letterSpacing: -1, paddingRight: 4, color: S.fg }}>{h.display || h.number}</Text>
                  <Small color={S.fg2}>{h.number === '112' ? 'Emergency' : h.name}</Small>
                </View>
              ))}
            </View>
          ) : null}
          {p.helplines ? (
            // Plain text for now; add real links here once the Terms and Privacy Policy pages exist on the website.
            <Small color={S.fg2} style={{ marginTop: 22, maxWidth: 360 }}>
              By continuing, you agree to our Terms and Privacy Policy.
            </Small>
          ) : null}
        </View>
        <View style={[styles.foot, { bottom: insets.bottom + 30 }]}>
          <Lines total={INTRO.length} index={page} color={S.fg} />
          <GoButton scene={S} onPress={nextPage} label={page < INTRO.length - 1 ? 'Next' : 'Set up my space'} />
        </View>
      </>,
    );
  }

  // ---------- F4: 18+ gate ----------
  if (step === 'adult') {
    const S = SCENES.mist;
    const pick = (k) => {
      if (k === 'u18') return s.setAgeBlocked(true); // BR-02: blocks, and AgeBlocked offers Tele-MANAS
      pickedAge.current = k;
      s.setAge(k);
    };
    const chosen = AGES.some(([k]) => k === s.age) ? s.age : null;
    return frame(
      S,
      <>
        <View style={[{ flex: 1 }, pad]}>
          <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" onPress={() => go(0)} />} help={false} />
          <ScrollView contentContainerStyle={{ paddingBottom: 160 }} showsVerticalScrollIndicator={false}>
            <Poster size="d2" color={S.fg} style={{ marginTop: 18 }}>first, <B>how old are you?</B></Poster>
            <Small color={S.fg2} style={{ marginTop: 8 }}>Soothely is made for adults. This only keeps the app safe.</Small>
            <View style={{ marginTop: 22 }}>
              <PickList scene={S} options={[['u18', 'under 18'], ...AGES]} value={chosen} onChange={pick} />
            </View>
          </ScrollView>
        </View>
        <View style={[styles.foot, { bottom: insets.bottom + 30 }]}>
          <Small color={S.fg} style={{ flex: 1, marginRight: 16, maxWidth: 260 }}>Next: sign in, or carry on as a guest.</Small>
          <GoButton
            scene={S}
            disabled={!chosen}
            label="Continue"
            onPress={() => {
              s.confirmAdult();
              if (s.age) pickedAge.current = s.age;
              to(s.isMember ? 'personalise' : 'account');
            }}
          />
        </View>
      </>,
    );
  }

  // ---------- Optional sign-in (after the 18+ gate) ----------
  if (step === 'account') {
    return frame(
      SCENES.mist,
      <OnboardingAccount
        onBack={() => to('adult')}
        onGuest={() => to('personalise')}
        onSignedIn={handleSignedIn}
      />,
    );
  }

  // ---------- Optional questions and the end ----------
  const S = SCENES.mist;
  let body;
  let foot;
  if (step === 'personalise') {
    body = (
      <>
        <Poster color={S.fg} style={{ marginTop: 40 }}>let’s make it <B>feel like yours.</B></Poster>
        <Body color={S.fg2} style={{ marginTop: 14, maxWidth: 360 }}>A few quick questions: your name and how you’d like to be guided. Less than a minute.</Body>
      </>
    );
    foot = (
      <>
        <Pill scene={S} title="Yes, personalise" onPress={next} />
        <TextButton title="Skip and go to Comfort Me" color={S.fg} onPress={() => finish('ComfortMe')} style={{ alignSelf: 'center', marginTop: 4 }} />
      </>
    );
  } else if (step === 'done') {
    body = (
      <>
        <Poster color={S.fg} style={{ marginTop: 40 }}>you’re <B>all set{s.name.trim() ? `, ${s.name.trim().toLowerCase()}` : ''}.</B></Poster>
        <Body color={S.fg2} style={{ marginTop: 14, maxWidth: 360 }}>Your Soothely space is ready. Start with a reset now, or look around first.</Body>
      </>
    );
    foot = (
      <>
        <Pill scene={S} title="Begin my reset" onPress={() => finish('ComfortMe')} />
        <TextButton title="Look around first" color={S.fg} onPress={() => finish(null)} style={{ alignSelf: 'center', marginTop: 4 }} />
      </>
    );
  } else {
    const q = {
      name: {
        title: ['what should we ', 'call you?'], sub: 'A name or nickname you’re comfortable with.',
        ui: (
          <TextInput
            value={s.name}
            onChangeText={s.setName}
            placeholder="your name"
            placeholderTextColor={COLORS.slate}
            selectionColor={COLORS.ember}
            returnKeyType="done"
            onSubmitEditing={next}
            accessibilityLabel="Your preferred name"
            style={[styles.input, { color: S.fg }]}
          />
        ),
      },
      gender: {
        title: ['how do you ', 'identify?'], sub: 'Optional. It helps us suggest a voice. You can change it later.',
        ui: (
          <PickList
            scene={S}
            size={26}
            options={GENDERS.map(([k, , t]) => [k, t.toLowerCase()])}
            value={s.gender}
            onChange={(k) => {
              s.setGender(k);
              if (k === 'male') s.setVoice('male');
              if (k === 'female') s.setVoice('female');
            }}
          />
        ),
      },
      goal: {
        title: ['what brings ', 'you here?'], sub: 'Pick what matters most right now.',
        ui: <PickList scene={S} size={24} options={GOALS.map(([k, , g]) => [k, g.toLowerCase()])} value={s.goal} onChange={s.setGoal} />,
      },
      tone: {
        title: ['how should we ', 'guide you?'], sub: 'Choose a style that feels right.',
        ui: <PickList scene={S} size={26} sub options={TONES} value={s.tone} onChange={s.setTone} />,
      },
      voice: {
        title: ['which voice do ', 'you prefer?'], sub: 'For guided audio. You can change this later in me.',
        ui: <PickList scene={S} options={[['female', 'her voice'], ['male', 'his voice'], ['any', 'no preference']]} value={s.voice} onChange={s.setVoice} />,
      },
      notify: { title: ['stay ', 'gently supported.'], sub: 'Mindful reminders, calming tips and new practices. Only when you want them.', ui: null },
      support: {
        title: ['if it’s ever too much, ', 'call.'], sub: 'If you’re in crisis or feel unsafe, reach out to someone you trust or a free helpline in India.',
        ui: null,
      },
    }[step];
    if (step === 'support') {
      q.ui = (
        <View style={{ gap: 14 }}>
          {s.helplines.map((h) => (
            <View key={h.number} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: FONT.bold, fontSize: 40, letterSpacing: -1.6, paddingRight: 4, color: S.fg }}>{h.display || h.number}</Text>
                <Small color={S.fg2}>{`${h.name} · ${h.note}`}</Small>
              </View>
              <Pill scene={S} title="call" onPress={() => Linking.openURL(`tel:${h.number}`)} style={{ height: 44, paddingHorizontal: 18 }} />
            </View>
          ))}
        </View>
      );
    }
    const qi = QUESTIONS.indexOf(step);
    body = (
      <>
        <Poster size="d2" color={S.fg} style={{ marginTop: 18 }}>{q.title[0]}<B>{q.title[1]}</B></Poster>
        <Small color={S.fg2} style={{ marginTop: 8, marginBottom: 20, fontSize: 13.5, lineHeight: 19 }}>{q.sub}</Small>
        {q.ui}
        <View style={{ marginTop: 26 }}><Lines total={QUESTIONS.length} index={qi} color={S.fg} fill /></View>
      </>
    );
    foot =
      step === 'notify' ? (
        <>
          <Pill
            scene={S}
            title="Turn on reminders"
            onPress={async () => {
              // Ask right away, so the system prompt appears on this tap, then confirm with one notification.
              const ok = await ensureNotifications();
              s.setReminders(ok);
              if (ok) notifyNow('Reminders are on', 'We’ll check in gently, a couple of times a day.');
              else if (notificationsBlocked()) Linking.openSettings();
              next();
            }}
          />
          <TextButton title="Not now" color={S.fg} onPress={next} style={{ alignSelf: 'center', marginTop: 4 }} />
        </>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <TextButton title="skip" color={S.fg} onPress={() => to('done')} label="Skip the questions" />
          <GoButton scene={S} onPress={next} label="Continue" />
        </View>
      );
  }

  return frame(
    S,
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[{ flex: 1 }, pad, { paddingBottom: insets.bottom + 24 }]}>
        <Header scene={S} left={step === 'done' ? <View /> : <RoundButton scene={S} icon="back" label="Back" onPress={() => (step === 'personalise' ? to(s.isMember ? 'adult' : 'account') : go(i - 1))} />} help={false} />
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
        {foot}
      </View>
    </KeyboardAvoidingView>,
  );
}

// Keeps the outgoing layer mounted on top and fades it away, so the new one shows through.
// The outgoing layer keeps its key, so it isn't remounted: its waves keep rolling as it fades.
function Crossfade({ id, render, duration = 650 }) {
  const [shown, setShown] = useState(id);
  const [ghost, setGhost] = useState(null);
  const v = useState(() => new Animated.Value(1))[0];
  if (id !== shown) {
    setGhost(shown);
    setShown(id);
  }
  useLayoutEffect(() => {
    if (ghost === null) return undefined;
    v.setValue(1);
    const a = Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    a.start(({ finished }) => finished && setGhost(null));
    return () => a.stop();
  }, [ghost, v, duration]);
  return [
    // Same component type in both roles, or React would remount it when it starts leaving.
    <Animated.View key={shown} pointerEvents="none" style={StyleSheet.absoluteFill}>{render(shown)}</Animated.View>,
    ghost !== null && ghost !== shown ? (
      <Animated.View key={ghost} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: v }]}>{render(ghost)}</Animated.View>
    ) : null,
  ];
}

const styles = StyleSheet.create({
  foot: { position: 'absolute', left: PAD, right: PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  input: { fontFamily: FONT.light, fontSize: 32, lineHeight: 41, letterSpacing: -1, paddingVertical: 10, paddingHorizontal: 0, paddingLeft: 0, paddingRight: 0, marginLeft: 0, borderBottomWidth: 1, borderBottomColor: 'rgba(18,24,38,0.2)' },
});
