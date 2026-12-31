import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Sea from '../components/Sea';
import { B, Body, GoogleMark, Header, Lines, PAD, Pill, PickList, Poster, RoundButton, Small, TextButton } from '../components/v11';
import OnboardingAccount from './OnboardingAccount';
import { useGoogleSignIn } from '../useGoogleSignIn';
import { useStore } from '../store';
import { FONT, useScenes } from '../theme';
import { useOptions } from '../live';

// F2 and F7: three welcome messages rotating on one screen (dusk, dawn, night with helplines).
const INTRO = [
  { scene: 'dusk', title: ['some days the water ', 'gets rough.'], body: 'Soothely helps you settle it, one small step at a time. No searching, no pressure.', amp: 16, tx: 120, face: 'worried' },
  { scene: 'dawn', title: ['tell soothe what it’s ', 'like in there.'], body: 'Pick a feeling. Soothe guides you through five small steps. Stop whenever you like.', amp: 8, tx: 200, face: 'calm' },
  { scene: 'night', title: ['and if it’s too much, ', 'there’s a lighthouse.'], body: 'Real people, free, any time of day or night.', amp: 5, tx: 250, stars: true, helplines: true, face: 'open' },
];

// Step ids in order. 'adult' is the F4 18+ gate (asks the age band) with no skip.
const FLOW = ['welcome', 'account', 'adult'];

export default function Onboarding({ onDone }) {
  const SCENES = useScenes();
  const s = useStore();
  // Bundled keys and icons, with any labels the admin renamed (GET /v1/config).
  const { AGES } = useOptions();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const compact = height < 700;

  // After signing out -> login; signed up without answering age -> 18+ gate; else welcome.
  const [startedSignedOut] = useState(() => s.signedOut && !s.isMember);
  const [i, setI] = useState(() => {
    if (s.signedOut && !s.isMember) return FLOW.indexOf('account');
    if (s.isMember) return FLOW.indexOf('adult');
    return 0;
  });
  const [accountStart, setAccountStart] = useState(() => (s.signedOut && !s.isMember ? 'login' : 'choose'));
  const [page, setPage] = useState(0);
  const [autoPaused, setAutoPaused] = useState(false);
  const [footTop, setFootTop] = useState(0);

  const fade = useState(() => new Animated.Value(1))[0];
  const msgFade = useState(() => new Animated.Value(1))[0];
  const busy = useRef(false);
  const msgBusy = useRef(false);
  const advancing = useRef(false);
  const ageTimer = useRef(null);
  const pickedAge = useRef(null);
  const gatePassed = useRef(false);
  const signedInRef = useRef(null);
  const googleFromWelcome = useRef(false);
  const needsPolicyBefore = useRef(false);
  const step = FLOW[i];

  // Single Google sign-in hook so cached token and consent state survive step changes.
  const google = useGoogleSignIn((data) => signedInRef.current?.(data));

  // Pause auto-rotation when reduce motion or a screen reader is enabled.
  useEffect(() => {
    let alive = true;
    let reduceOn = false;
    let readerOn = false;
    const sync = () => { if (alive) setAutoPaused(reduceOn || readerOn); };
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { reduceOn = !!v; sync(); }).catch(() => {});
    // The web build always answers true here, which would stop the messages for everyone.
    if (Platform.OS !== 'web') AccessibilityInfo.isScreenReaderEnabled().then((v) => { readerOn = !!v; sync(); }).catch(() => {});
    const subReduce = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => { reduceOn = !!v; sync(); });
    const subReader = AccessibilityInfo.addEventListener('screenReaderChanged', (v) => { readerOn = !!v; sync(); });
    return () => {
      alive = false;
      subReduce.remove();
      subReader.remove();
    };
  }, []);

  // Clear the age-band advance timer on unmount.
  useEffect(() => () => clearTimeout(ageTimer.current), []);

  // Step transitions dip out, swap the step, then rise in.
  const swap = useCallback((apply) => {
    if (busy.current) return;
    busy.current = true;
    Animated.timing(fade, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      busy.current = false;
      apply();
    });
  }, [fade]);
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [i, fade]);

  // Only the welcome message text fades between messages; buttons stay still.
  const swapMsg = useCallback((nextPage) => {
    if (msgBusy.current) return;
    msgBusy.current = true;
    Animated.timing(msgFade, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      msgBusy.current = false;
      setPage(nextPage);
    });
  }, [msgFade]);
  useEffect(() => {
    if (step !== 'welcome') return;
    Animated.timing(msgFade, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [page, step, msgFade]);

  // Rotate the three welcome messages every 5 s unless paused or Google is busy.
  useEffect(() => {
    if (step !== 'welcome' || autoPaused || google.busy) return undefined;
    const t = setTimeout(() => swapMsg((page + 1) % INTRO.length), 5000);
    return () => clearTimeout(t);
  }, [step, page, autoPaused, google.busy, swapMsg]);

  const to = useCallback((id) => swap(() => setI(FLOW.indexOf(id))), [swap]);
  const finish = () => {
    s.completeOnboarding();
    onDone(null);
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
    if (gatePassed.current || p?.adultConfirmed) finish();
    else to('adult');
  };
  useEffect(() => {
    signedInRef.current = handleSignedIn;
  });

  // Only from welcome: move to login view when Google asks for policy consent or errors.
  useEffect(() => {
    if (step !== 'welcome') {
      googleFromWelcome.current = false;
      return;
    }
    if (!googleFromWelcome.current) return;
    const becameNeedsPolicy = google.needsPolicy && !needsPolicyBefore.current;
    if (becameNeedsPolicy || google.error) {
      googleFromWelcome.current = false;
      setAccountStart('login');
      to('account');
    } else if (!google.busy) {
      googleFromWelcome.current = false;
    }
  }, [step, google.needsPolicy, google.error, google.busy, to]);

  const pad = { paddingTop: insets.top + 8, paddingHorizontal: PAD };
  const anim = { flex: 1, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] };

  // Scale the sea's height in Sea's 780-frame so tall phones don't open a wide empty sky gap.
  const toBase = (y) => Math.round((y / Math.max(1, height)) * 780);
  // On short phones the water line moves up, so Soothe never sits behind the welcome buttons.
  const heroBase = toBase(Math.min(height * 0.692, 540 + Math.max(0, height - 780) * 0.12, footTop ? footTop - 24 : height));
  const qBase = toBase(Math.min(height - (insets.bottom + 178), height * 0.72));

  const seaKey = step === 'welcome' ? `intro-${page}` : 'mist';
  const renderSea = (k) => {
    if (k.startsWith('intro-')) {
      const p = INTRO[Number(k.slice(6))];
      return <Sea scene={SCENES[p.scene]} base={heroBase} amp={p.amp} freq={1.6} speed={1.2} turtle tx={p.tx} stars={p.stars} face={p.face} />;
    }
    return <Sea scene={SCENES.mist} base={qBase} amp={4} freq={1.4} speed={0.8} />;
  };
  const frame = (S, content) => (
    <View style={{ flex: 1, backgroundColor: S.sky0 }}>
      <StatusBar style={S.dark ? 'light' : 'dark'} />
      <Crossfade id={seaKey} render={renderSea} />
      <Animated.View style={anim}>{content}</Animated.View>
    </View>
  );

  // ---------- Welcome: one screen with rotating messages ----------
  if (step === 'welcome') {
    const p = INTRO[page];
    const S = SCENES[p.scene];
    return frame(
      S,
      <View style={[{ flex: 1 }, pad, { paddingBottom: insets.bottom + (compact ? 16 : 24) }]}>
        <Pressable
          style={{ flex: 1 }}
          disabled={google.busy}
          // After a tap the person is in charge: the messages stop changing by themselves.
          onPress={() => {
            if (google.busy) return;
            setAutoPaused(true);
            swapMsg((page + 1) % INTRO.length);
          }}
          // No label: it would replace the message a screen reader should read out.
          accessibilityRole="button"
          accessibilityHint="Shows the next message"
        >
          <Animated.View style={{ opacity: msgFade, paddingTop: compact ? 18 : 34 }}>
            <Poster size={compact ? 'd2' : 'd1'} color={S.fg}>
              {p.title[0]}<B>{p.title[1]}</B>
            </Poster>
            <Body color={S.fg2} style={{ marginTop: compact ? 10 : 16, maxWidth: 360 }}>{p.body}</Body>
            {p.helplines ? (
              <View style={{ flexDirection: 'row', gap: 26, marginTop: compact ? 16 : 22 }}>
                {s.helplines.slice(0, 2).map((h) => (
                  <View key={h.number}>
                    <Text style={{ fontFamily: FONT.bold, fontSize: compact ? 30 : 34, letterSpacing: -1, paddingRight: 4, color: S.fg }}>{h.display || h.number}</Text>
                    <Small color={S.fg2}>{h.number === '112' ? 'Emergency' : h.name}</Small>
                  </View>
                ))}
              </View>
            ) : null}
          </Animated.View>
        </Pressable>

        <View style={styles.welcomeFoot} onLayout={(e) => setFootTop(e.nativeEvent.layout.y)}>
          <View style={{ marginBottom: compact ? 4 : 16 }}>
            <Lines total={INTRO.length} index={page} color={S.fg} />
          </View>
          {google.available ? (
            <>
              <Pill
                scene={S}
                outline
                icon={<GoogleMark />}
                title={google.busy ? 'Connecting…' : 'Continue with Google'}
                disabled={google.busy}
                onPress={() => {
                  if (google.busy) return;
                  if (google.needsPolicy && !google.agreed) {
                    google.setError('Please tick the box to agree first.');
                    setAccountStart('login');
                    to('account');
                    return;
                  }
                  needsPolicyBefore.current = google.needsPolicy;
                  googleFromWelcome.current = true;
                  google.signIn();
                }}
              />
              <Pill
                scene={S}
                title="Log in with email"
                disabled={google.busy}
                onPress={() => {
                  setAccountStart('login');
                  to('account');
                }}
              />
              <TextButton
                title="I’m new here"
                color={S.fg}
                disabled={google.busy}
                onPress={() => {
                  if (!google.busy) to('adult');
                }}
                style={{ alignSelf: 'center' }}
              />
            </>
          ) : (
            <>
              <Pill
                scene={S}
                title="Log in with email"
                disabled={google.busy}
                onPress={() => {
                  setAccountStart('login');
                  to('account');
                }}
              />
              <Pill
                scene={S}
                outline
                title="I’m new here"
                disabled={google.busy}
                onPress={() => to('adult')}
              />
            </>
          )}
          <Small color={S.fg} style={styles.terms}>
            By continuing, you agree to our Terms and Privacy Policy.
          </Small>
        </View>
      </View>,
    );
  }

  // ---------- F4: 18+ gate ----------
  if (step === 'adult') {
    const S = SCENES.mist;
    const pick = (k) => {
      if (k === 'u18') return s.setAgeBlocked(true); // BR-02: blocks, and AgeBlocked offers Tele-MANAS
      if (advancing.current) return undefined;
      advancing.current = true;
      pickedAge.current = k;
      s.setAge(k);
      s.confirmAdult();
      gatePassed.current = true;
      ageTimer.current = setTimeout(() => {
        advancing.current = false;
        if (s.isMember) {
          finish();
        } else {
          setAccountStart('choose');
          to('account');
        }
      }, 250);
      return undefined;
    };
    const chosen = AGES.some(([k]) => k === s.age) ? s.age : null;
    const backButton = s.isMember ? (
      <View style={{ width: 40, height: 40 }} />
    ) : (
      <RoundButton
        scene={S}
        icon="back"
        label="Back"
        onPress={() => {
          clearTimeout(ageTimer.current);
          advancing.current = false;
          if (startedSignedOut) {
            setAccountStart('login');
            to('account');
          } else {
            to('welcome');
          }
        }}
      />
    );
    return frame(
      S,
      <View style={[{ flex: 1 }, pad, { paddingBottom: insets.bottom + 24 }]}>
        <Header scene={S} left={backButton} help={false} />
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
          <Poster size="d2" color={S.fg} style={{ marginTop: 18 }}>first, <B>how old are you?</B></Poster>
          <Small color={S.fg2} style={{ marginTop: 8 }}>Soothely is made for adults. This only keeps the app safe.</Small>
          <View style={{ marginTop: 22 }}>
            <PickList scene={S} options={[['u18', 'under 18'], ...AGES]} value={chosen} onChange={pick} />
          </View>
        </ScrollView>
      </View>,
    );
  }

  // ---------- Account (login before gate, or choose/signup after gate) ----------
  return frame(
    SCENES.mist,
    <OnboardingAccount
      key={accountStart}
      start={accountStart}
      google={google}
      onBack={accountStart === 'login' ? (startedSignedOut ? null : () => to('welcome')) : () => to('adult')}
      onNew={() => to('adult')}
      onGuest={finish}
      onSignedIn={handleSignedIn}
    />,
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
    <Animated.View key={shown} pointerEvents="none" style={StyleSheet.absoluteFill}>{render(shown)}</Animated.View>,
    ghost !== null && ghost !== shown ? (
      <Animated.View key={ghost} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: v }]}>{render(ghost)}</Animated.View>
    ) : null,
  ];
}

const styles = StyleSheet.create({
  welcomeFoot: { gap: 10, paddingTop: 12 },
  terms: { textAlign: 'center', marginTop: 4, opacity: 0.85 },
});
