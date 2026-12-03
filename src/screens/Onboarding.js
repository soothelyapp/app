import { useEffect, useState } from 'react';
import { Animated, Easing, Linking, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Sea from '../components/Sea';
import { B, Body, GoButton, Header, Lines, PAD, Pill, PickList, Poster, RoundButton, Small, TextButton } from '../components/v11';
import { useStore } from '../store';
import { COLORS, FONT, useScenes } from '../theme';
import { AGES, GENDERS, GOALS } from '../options';
import { ensureNotifications, notificationsBlocked, notifyNow } from '../notify';

// F2 to F7: three welcome pages (night, dusk, dawn), the 18+ gate (F4, BR-02), then the
// optional questions. Look only changed in v1.1; flow and saved answers are the same.
const INTRO = [
  { scene: 'dusk', title: ['some days the water ', 'gets rough.'], body: 'Soothely helps you settle it, in about ten minutes. No account, no searching.', amp: 16, tx: 120, face: 'worried' },
  { scene: 'dawn', title: ['tell sooth what it’s ', 'like in there.'], body: 'Pick a feeling. Sooth guides you through five small steps. Stop whenever you like.', amp: 8, tx: 200, face: 'calm' },
  { scene: 'night', title: ['and if it’s too much, ', 'there’s a lighthouse.'], body: 'Real people, free, any time of day or night.', amp: 5, tx: 250, stars: true, helplines: true, face: 'open' },
];

const TONES = [
  ['gentle', 'gentle and supportive', 'Calm, warm and reassuring'],
  ['direct', 'direct and practical', 'Straightforward and action-focused'],
  ['balance', 'a bit of both', 'A mix of comfort and clear steps'],
];

// Step ids in order. 'adult' is the F4 18+ gate (asks the age band): no skip, and every later
// skip comes after it. The colour picker is hidden in v1.1 (only night is designed).
const FLOW = ['intro', 'adult', 'personalise', 'name', 'gender', 'goal', 'tone', 'voice', 'notify', 'support', 'done'];
const QUESTIONS = FLOW.slice(3, -1);

export default function Onboarding({ onDone }) {
  const SCENES = useScenes();
  const s = useStore();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [page, setPage] = useState(0);
  // The page we're leaving stays on top and fades out, so skies blend instead of jumping.
  const [leaving, setLeaving] = useState(null);
  const leaveFade = useState(() => new Animated.Value(0))[0];
  const fade = useState(() => new Animated.Value(1))[0];
  const step = FLOW[i];

  const go = (n) => {
    Animated.timing(fade, { toValue: 0, duration: 130, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => setI(n));
  };
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [i, page, fade]);
  const next = () => go(i + 1);
  const to = (id) => go(FLOW.indexOf(id));
  const finish = (target) => {
    s.completeOnboarding();
    onDone(target);
  };
  const pad = { paddingTop: insets.top + 8, paddingHorizontal: PAD };
  const anim = { flex: 1, opacity: fade };

  // ---------- Welcome: three pages ----------
  if (step === 'intro') {
    const p = INTRO[page];
    const S = SCENES[p.scene];
    const nextPage = () => {
      if (page < INTRO.length - 1) {
        fade.setValue(0);
        setLeaving(page);
        leaveFade.setValue(1);
        Animated.timing(leaveFade, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(({ finished }) => finished && setLeaving(null));
        setPage(page + 1);
      } else next();
    };
    return (
      <View style={{ flex: 1, backgroundColor: S.sky0 }}>
        <StatusBar style={S.dark ? 'light' : 'dark'} />
        <Sea key={p.scene} scene={S} base={540} amp={p.amp} freq={1.6} speed={1.2} turtle tx={p.tx} stars={p.stars} face={p.face} />
        {leaving !== null ? (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: leaveFade }]}>
            <Sea key={`out-${INTRO[leaving].scene}`} scene={SCENES[INTRO[leaving].scene]} base={540} amp={INTRO[leaving].amp} freq={1.6} speed={1.2} turtle tx={INTRO[leaving].tx} stars={INTRO[leaving].stars} face={INTRO[leaving].face} />
          </Animated.View>
        ) : null}
        <Animated.View style={[anim, pad]}>
          <Header
            scene={S}
            left={<Small color={S.fg2} style={{ fontFamily: FONT.sansMedium, fontSize: 13 }}>{`${page + 1} of ${INTRO.length}`}</Small>}
            right={page < INTRO.length - 1 ? <TextButton title="skip" color={S.fg} onPress={next} label="Skip the welcome" /> : <View />}
          />
          <Poster color={S.fg} style={{ marginTop: 28 }}>{p.title[0]}<B>{p.title[1]}</B></Poster>
          <Body color={S.fg2} style={{ marginTop: 16, maxWidth: 290 }}>{p.body}</Body>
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
            <Small color={S.fg2} style={{ marginTop: 22, maxWidth: 260 }}>
              By continuing, you agree to our <Text style={{ textDecorationLine: 'underline' }}>Terms</Text> and <Text style={{ textDecorationLine: 'underline' }}>Privacy Policy</Text>.
            </Small>
          ) : null}
        </Animated.View>
        <View style={[styles.foot, { bottom: insets.bottom + 30 }]}>
          <Lines total={INTRO.length} index={page} color={S.fg} />
          <GoButton scene={S} onPress={nextPage} label={page < INTRO.length - 1 ? 'Next' : 'Get started'} />
        </View>
      </View>
    );
  }

  // ---------- F4: 18+ gate ----------
  if (step === 'adult') {
    const S = SCENES.mist;
    const pick = (k) => {
      if (k === 'u18') return s.setAgeBlocked(true); // BR-02: blocks, and AgeBlocked offers Tele-MANAS
      s.setAge(k);
    };
    const chosen = AGES.some(([k]) => k === s.age) ? s.age : null;
    return (
      <View style={{ flex: 1, backgroundColor: S.sky0 }}>
        <StatusBar style="dark" />
        <Sea scene={S} base={700} amp={4} freq={1.4} speed={0.8} />
        <Animated.View style={[anim, pad]}>
          <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" onPress={() => go(0)} />} help={false} />
          <ScrollView contentContainerStyle={{ paddingBottom: 160 }} showsVerticalScrollIndicator={false}>
            <Poster size="d2" color={S.fg} style={{ marginTop: 18 }}>first, <B>how old are you?</B></Poster>
            <Small color={S.fg2} style={{ marginTop: 8 }}>Soothely is made for adults. This only keeps the app safe.</Small>
            <View style={{ marginTop: 22 }}>
              <PickList scene={S} options={[['u18', 'under 18'], ...AGES]} value={chosen} onChange={pick} />
            </View>
          </ScrollView>
        </Animated.View>
        <View style={[styles.foot, { bottom: insets.bottom + 30 }]}>
          <Small color={S.fg2} style={{ maxWidth: 170 }}>No sign-up. You can save your progress later.</Small>
          <GoButton
            scene={S}
            disabled={!chosen}
            label="Continue as guest"
            onPress={() => {
              s.confirmAdult();
              next();
            }}
          />
        </View>
      </View>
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
        <Body color={S.fg2} style={{ marginTop: 14, maxWidth: 300 }}>A few quick questions: your name and how you’d like to be guided. Less than a minute.</Body>
      </>
    );
    foot = (
      <>
        <Pill scene={S} title="Yes, personalise" onPress={next} />
        <TextButton title="Skip and go to Comfort Me" color={S.fg} onPress={() => finish('ComfortMe')} style={{ alignSelf: 'center', marginTop: 4 }} />
        {/* After the 18+ gate, so it can't be used to get round it. The account's own answers win at log-in. */}
        <TextButton title="I already have an account" color={S.fg2} onPress={() => finish('LogIn')} style={{ alignSelf: 'center' }} />
      </>
    );
  } else if (step === 'done') {
    body = (
      <>
        <Poster color={S.fg} style={{ marginTop: 40 }}>you’re <B>all set{s.name.trim() ? `, ${s.name.trim().toLowerCase()}` : ''}.</B></Poster>
        <Body color={S.fg2} style={{ marginTop: 14, maxWidth: 300 }}>Your Soothely space is ready. Start with a reset now, or look around first.</Body>
      </>
    );
    foot = (
      <>
        <Pill scene={S} title="Begin my 10-minute reset" onPress={() => finish('ComfortMe')} />
        <TextButton title="Explore home" color={S.fg} onPress={() => finish(null)} style={{ alignSelf: 'center', marginTop: 4 }} />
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
            placeholderTextColor="#9AA3AF"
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
          <TextButton title="skip" color={S.fg2} onPress={() => to('done')} label="Skip the questions" />
          <GoButton scene={S} onPress={next} label="Continue" />
        </View>
      );
  }

  return (
    <View style={{ flex: 1, backgroundColor: S.sky0 }}>
      <StatusBar style="dark" />
      <Sea key={step === 'done' ? 'done' : 'q'} scene={S} base={step === 'done' ? 540 : 720} amp={step === 'done' ? 3 : 4} freq={1.4} speed={0.8} turtle={step === 'done'} tx={250} face="happy" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[{ flex: 1 }, pad, { paddingBottom: insets.bottom + 24 }]}>
          <Header scene={S} left={step === 'done' ? <View /> : <RoundButton scene={S} icon="back" label="Back" onPress={() => go(i - 1)} />} help={false} />
          <Animated.View style={anim}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {body}
            </ScrollView>
            {foot}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  foot: { position: 'absolute', left: PAD, right: PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  input: { fontFamily: FONT.light, fontSize: 32, letterSpacing: -1, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(18,24,38,0.2)' },
});
