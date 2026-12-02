import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, TextInput, View, Linking, KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Turtle from '../components/Turtle';
import Press from '../components/Press';
import { LookGrid, ModeSwitch } from '../components/ThemePicker';
import { Badge, Button, Choice, Dots, Gradient, Group, H, Hills, ListRow, P, Steps, TopBar } from '../components/ui';
import { useStore } from '../store';
import { GENDER_PALETTE, PALETTES, radius, type, useTheme } from '../theme';
import { AGES, GENDERS, GOALS, goalLabel } from '../options';
import { FEATURES } from '../features';
import { ensureNotifications, notificationsBlocked, notifyNow } from '../notify';

const INTRO = [
  {
    title: 'Hi there!', body: 'A little support to help you pause, find calm and take your next small step.',
    points: [['heart-outline', 'rose', 'Quick emotional support', 'for tough moments'], ['flower-outline', 'lilac', 'Guided practices', 'that calm and comfort you'], ['footsteps-outline', 'sun', 'Simple, doable steps', 'to feel better']],
  },
  {
    title: 'Calm in 10 minutes', body: 'Tell us how you feel. We’ll guide you through a short reset, by audio or step by step.',
    points: [['flame-outline', 'rose', 'Angry, anxious, sad…', '5 feelings, 25 gentle steps'], ['headset-outline', 'sky', 'Listen or go at your pace', 'two ways to reset'], ['leaf-outline', 'mint', 'Breathing & grounding', 'whenever you need it']],
  },
  {
    sooth: true,
    title: 'Talk it out, privately', body: 'Chat with Sooth, your comforting companion, any time of day.',
    points: [['chatbubbles-outline', 'lilac', 'A kind listener', 'no judgement, ever'], ['lock-closed-outline', 'mint', 'Private by design', 'your words stay on your phone'], ['call-outline', 'rose', 'Real help, one tap away', 'helplines when it’s too much']],
  },
].filter((p) => !p.sooth || FEATURES.sooth);

const TONES = [
  ['gentle', 'leaf-outline', 'Gentle & Supportive', 'Calm, warm and reassuring', 'lilac'],
  ['direct', 'flash-outline', 'Direct & Practical', 'Straightforward and action-focused', 'sun'],
  ['balance', 'options-outline', 'A Balance of Both', 'A mix of comfort and clear steps', 'mint'],
];

// Step ids in order. 'adult' is the F4 18+ gate: no Skip, and every later Skip comes after it.
// Questions (with progress bar) sit between 'personalise' and 'done'.
const FLOW = ['intro', 'adult', 'personalise', 'name', 'gender', 'age', 'goal', 'look', 'tone', 'voice', 'notify', 'support', 'done'];
const QUESTIONS = FLOW.slice(3, -1);

export default function Onboarding({ onDone }) {
  const { c, palette, setPalette } = useTheme();
  const s = useStore();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [i, setI] = useState(0);
  const [page, setPage] = useState(0);
  const pager = useRef(null);
  const fade = useRef(new Animated.Value(1)).current;
  const dir = useRef(1);
  const step = FLOW[i];

  const go = (n) => {
    dir.current = n > i ? 1 : -1;
    Animated.timing(fade, { toValue: 0, duration: 130, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => setI(n));
  };
  // Fade in only after the new step has mounted. Starting it earlier breaks when the step
  // swaps in a different Animated.View (intro <-> questions): unmounting the old view
  // detaches `fade`, which stops the running animation and leaves the screen invisible.
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [i, fade]);
  const next = () => go(i + 1);
  const to = (id) => go(FLOW.indexOf(id));
  // Saves every answer to the server (or queues it offline), then leaves onboarding.
  const finish = (target) => {
    s.completeOnboarding();
    onDone(target);
  };

  const anim = { flex: 1, opacity: fade, transform: [{ translateX: fade.interpolate({ inputRange: [0, 1], outputRange: [24 * dir.current, 0] }) }] };
  const skip = <Press onPress={() => to('done')}><Text style={[type.headline, { color: c.accent, fontWeight: '600' }]}>Skip</Text></Press>;
  const pad = { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 };

  // ---------- Swipeable intro ----------
  if (step === 'intro') {
    const pageW = width;
    return (
      <Gradient>
        <Hills height={130} />
        <Animated.View style={[{ flex: 1 }, pad, { opacity: fade }]}>
          <ScrollView
            ref={pager}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageW))}
            onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageW))}
            scrollEventThrottle={64}
            style={{ flex: 1 }}
            contentContainerStyle={{ alignItems: 'stretch', flexGrow: 1 }}
          >
            {INTRO.map((p, k) => (
              <View key={p.title} style={{ width: pageW, paddingHorizontal: 22, paddingTop: 20, justifyContent: 'center' }}>
                <View style={{ alignItems: 'center' }}><Turtle size={120} /></View>
                <H size="largeTitle" style={{ marginTop: 18 }}>{p.title}</H>
                <P style={{ marginTop: 8, paddingHorizontal: 8 }}>{p.body}</P>
                <View style={{ marginTop: 18, gap: 10 }}>
                  {p.points.map(([icon, tint, t, d]) => (
                    <View key={t} style={[styles.benefit, { backgroundColor: c.card }]}>
                      <Badge icon={icon} tint={tint} />
                      <View style={{ flex: 1 }}>
                        <Text style={[type.headline, { color: c.text, fontSize: 16 }]}>{t}</Text>
                        <Text style={[type.footnote, { color: c.secondary }]}>{d}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
          <View style={{ paddingHorizontal: 22 }}>
            <Dots total={INTRO.length} index={page} />
            <Button
              title={page < INTRO.length - 1 ? 'Next' : 'Get Started'}
             
              onPress={() => (page < INTRO.length - 1 ? (pager.current?.scrollTo({ x: (page + 1) * pageW, animated: true }), setPage(page + 1)) : next())}
              style={{ marginTop: 18 }}
            />
            <P style={[type.footnote, { marginTop: 12 }]}>
              By continuing, you agree to our <Text style={{ color: c.accent }}>Terms & Conditions</Text> and <Text style={{ color: c.accent }}>Privacy Policy</Text>.
            </P>
          </View>
        </Animated.View>
      </Gradient>
    );
  }

  let body;
  if (step === 'adult') {
    body = (
      <>
        <TopBar onBack={() => go(0)} />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <View style={{ alignItems: 'center' }}>
            <View style={[styles.bigIcon, { backgroundColor: c.accentSoft }]}>
              <Ionicons name="shield-checkmark-outline" size={54} color={c.accent} />
            </View>
          </View>
          <H size="largeTitle" style={{ marginTop: 20 }}>Soothely is for adults</H>
          <P style={{ marginTop: 10 }}>To keep everyone safe, Soothely is made for people aged 18 and over. Please confirm your age to continue.</P>
        </View>
        <Button title="I’m 18 or over" onPress={() => { s.confirmAdult(); next(); }} />
        <Button variant="outline" title="I’m under 18" onPress={() => s.setAgeBlocked(true)} style={{ marginTop: 10 }} />
      </>
    );
  } else if (step === 'personalise') {
    body = (
      <>
        <TopBar onBack={() => go(FLOW.indexOf('adult'))} />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <View style={{ alignItems: 'center' }}><Turtle size={140} /></View>
          <H size="largeTitle" style={{ marginTop: 20 }}>Let’s make Soothely feel like yours</H>
          <P style={{ marginTop: 10 }}>A few quick questions: your name, how you’d like to be guided, and a look that feels calm to you. Less than a minute.</P>
        </View>
        <Button title="Yes, personalise" onPress={next} />
        <Button variant="text" title="Skip and go to Comfort Me" onPress={() => finish('ComfortMe')} />
        {/* After the 18+ gate, so it can't be used to get round it. The account's own answers win at log-in. */}
        <Button variant="text" title="I already have an account" onPress={() => finish('LogIn')} />
      </>
    );
  } else if (step === 'done') {
    const look = PALETTES[palette];
    body = (
      <>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <View style={{ alignItems: 'center' }}><Turtle size={160} /></View>
          <H size="largeTitle" style={{ marginTop: 22 }}>You’re all set!</H>
          <P style={{ marginTop: 10, paddingHorizontal: 10 }}>
            {s.name.trim() ? `${s.name.trim()}, your` : 'Your'} Soothely space is ready. Start with instant support or explore more anytime.
          </P>
          <View style={[styles.summary, { backgroundColor: c.card }]}>
            {[
              ['color-palette-outline', `${look?.name || 'Lavender'} look`],
              ['chatbubble-ellipses-outline', TONES.find((t) => t[0] === s.tone)?.[2]],
              ['flag-outline', goalLabel(s.goal)],
            ].map(([icon, label]) => (
              <View key={icon} style={styles.summaryRow}>
                <Ionicons name={icon} size={18} color={c.accent} />
                <Text style={[type.subhead, { color: c.text }]}>{label}</Text>
              </View>
            ))}
          </View>
        </View>
        <Button title="Go to Comfort Me" onPress={() => finish('ComfortMe')} />
        <Button variant="text" title="Explore Home" onPress={() => finish(null)} style={{ marginTop: 6 }} />
      </>
    );
  } else {
    const q = {
      name: {
        title: 'What should we call you?', sub: 'Choose a name or nickname you’re comfortable with.',
        ui: (
          <View style={[styles.input, { backgroundColor: c.card, borderColor: c.separator }]}>
            <Ionicons name="person-outline" size={20} color={c.tertiary} />
            <TextInput value={s.name} onChangeText={s.setName} placeholder="Your preferred name" placeholderTextColor={c.tertiary} selectionColor={c.accent} returnKeyType="done" onSubmitEditing={next} style={[type.body, { flex: 1, color: c.text }]} />
          </View>
        ),
      },
      gender: {
        title: 'How do you identify?', sub: 'Optional. It helps us suggest a look and voice. You can change both later.',
        ui: GENDERS.map(([k, icon, t]) => (
          <Choice
            key={k}
            icon={icon}
            title={t}
            sub={`Suggested look: ${PALETTES[GENDER_PALETTE[k]].name}`}
            selected={s.gender === k}
            onPress={() => {
              s.setGender(k);
              setPalette(GENDER_PALETTE[k]);
              if (k === 'male') s.setVoice('male');
              if (k === 'female') s.setVoice('female');
            }}
          />
        )),
      },
      age: {
        title: 'What is your age range?', sub: 'Optional. It helps us keep the experience relevant. Soothely is for adults 18 and over.',
        ui: AGES.map(([k, a]) => <Choice key={k} title={a} selected={s.age === k} onPress={() => s.setAge(k)} />),
      },
      goal: {
        title: 'What brings you here?', sub: 'Pick what matters most right now.',
        ui: GOALS.map(([k, icon, g]) => <Choice key={k} icon={icon} title={g} selected={s.goal === k} onPress={() => s.setGoal(k)} />),
      },
      look: {
        title: 'Pick a look that feels calm', sub: 'Tap to preview. The whole app changes instantly.',
        noArt: true,
        ui: (
          <>
            <LookGrid />
            <View style={{ height: 14 }} />
            <ModeSwitch />
          </>
        ),
      },
      tone: {
        title: 'How would you like us to guide you?', sub: 'Choose a style that feels right for you.',
        ui: TONES.map(([k, icon, t, d, tint]) => <Choice key={k} icon={icon} tint={tint} title={t} sub={d} selected={s.tone === k} onPress={() => s.setTone(k)} />),
      },
      voice: {
        title: 'Which voice do you prefer?', sub: 'For guided audio. You can change this later in Settings.',
        ui: (
          <>
            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
              {[['female', 'Female', 'Calm & soothing'], ['male', 'Male', 'Warm & reassuring']].map(([k, t, d]) => {
                const on = s.voice === k;
                return (
                  <Press key={k} haptic onPress={() => s.setVoice(k)} style={[styles.voice, { backgroundColor: on ? c.accentSoft : c.card, borderColor: on ? c.accent : c.separator }]}>
                    <Badge icon={k === 'female' ? 'woman-outline' : 'man-outline'} tint={k === 'female' ? 'rose' : 'sky'} size={52} />
                    <Text style={[type.headline, { color: c.text, marginTop: 10 }]}>{t}</Text>
                    <Text style={[type.footnote, { color: c.secondary }]}>{d}</Text>
                    <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? c.accent : c.tertiary} style={{ marginTop: 10 }} />
                  </Press>
                );
              })}
            </View>
            <Choice icon="pulse-outline" title="No preference" selected={s.voice === 'any'} onPress={() => s.setVoice('any')} />
          </>
        ),
      },
      notify: { title: 'Stay gently supported', sub: 'Mindful reminders, calming tips and new practices. Only when you want them.', icon: 'notifications', ui: null },
      support: {
        title: 'Need immediate support?', sub: 'If you’re in crisis or feel unsafe, please reach out to a trusted person or a helpline in India.', icon: 'medkit',
        ui: (
          <Group>
            {s.helplines.map((h, k) => (
              <ListRow key={h.number} icon="call-outline" tint={h.number === '112' ? 'rose' : 'lilac'} title={h.name} sub={`${h.display || h.number} · ${h.note}`} last={k === s.helplines.length - 1} onPress={() => Linking.openURL(`tel:${h.number}`)} />
            ))}
          </Group>
        ),
      },
    }[step];

    const qi = QUESTIONS.indexOf(step);
    body = (
      <>
        <TopBar onBack={() => go(i - 1)} right={skip} />
        <Steps total={QUESTIONS.length} index={qi} style={{ marginBottom: 18, marginHorizontal: 30 }} />
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {q.noArt ? null : (
            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              {q.icon ? (
                <View style={[styles.bigIcon, { backgroundColor: c.accentSoft }]}>
                  <Ionicons name={q.icon} size={54} color={c.accent} />
                </View>
              ) : (
                <Turtle size={100} />
              )}
            </View>
          )}
          <H size="title">{q.title}</H>
          <P style={{ marginTop: 8, marginBottom: 20 }}>{q.sub}</P>
          {q.ui}
        </ScrollView>
        {step === 'notify' ? (
          <>
            <Button
              title="Enable notifications"
              onPress={async () => {
                // Ask right away, so the system prompt appears on this tap, then confirm with one notification.
                const ok = await ensureNotifications();
                s.setReminders(ok);
                if (ok) notifyNow('Reminders are on', 'We’ll check in gently, a couple of times a day.');
                else if (notificationsBlocked()) Linking.openSettings();
                next();
              }}
            />
            <Button variant="text" title="Not now" onPress={next} style={{ marginTop: 6 }} />
          </>
        ) : (
          <Button title="Continue" onPress={next} style={{ marginTop: 10 }} />
        )}
      </>
    );
  }

  return (
    <Gradient>
      <Hills height={130} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[{ flex: 1, paddingHorizontal: 22 }, pad]}>
          <Animated.View style={anim}>{body}</Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Gradient>
  );
}

const styles = StyleSheet.create({
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: radius.md },
  input: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 56, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: 16 },
  voice: { flex: 1, alignItems: 'center', padding: 16, borderRadius: radius.lg, borderWidth: 1.5 },
  bigIcon: { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center' },
  summary: { marginTop: 22, borderRadius: radius.md, padding: 14, gap: 10 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
