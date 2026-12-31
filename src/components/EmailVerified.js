import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  Keyboard,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useReducedMotion } from './motion';
import { PAD, Pill, Poster, Small } from './v11';
import { COLORS, SCENES } from '../theme';

// Base artboard in logical px at 190 px envelope width; scaled uniformly on short screens.
const BASE_EW = 190;
const BASE_EH = 126;
const PAD_SVG = 4;
const ENV_VB_W = BASE_EW + PAD_SVG * 2; // 198
const ENV_VB_H = BASE_EH + PAD_SVG * 2; // 134
const FLAP_H = 82;
const FLAP_TIP = 78;
const HINGE_Y = PAD_SVG; // top edge of the envelope body inside the padded SVG box
const LETTER_W = 150;
const LETTER_H = 100;
const LETTER_VB_W = LETTER_W + PAD_SVG * 2;
const LETTER_VB_H = LETTER_H + PAD_SVG * 2;
const LETTER_REST_TOP = PAD_SVG + 24; // tucked below the closed flap diagonal
const LETTER_RISE = 52; // rises so the bottom stays tucked behind the front pocket
const BADGE_R = 26;
const BADGE_CX = LETTER_VB_W / 2;
const BADGE_CY = PAD_SVG + 38;
const STAGE_W = 280;
const STAGE_H = 276;
const ENV_LEFT = (STAGE_W - ENV_VB_W) / 2;
const ENV_TOP = 110;
const RAY_SIZE = 460; // wider than the stage: the glow spreads softly past the envelope
const RAY_CENTER = RAY_SIZE / 2;
const RAY_COUNT = 12;
const BADGE_BOX = BADGE_R * 2 + PAD_SVG * 2; // square wrapper centered on the badge
const BADGE_MID = BADGE_BOX / 2;

// Slightly darker moonlight cream for inside paper so layers read clearly without gradients.
const INNER_PAPER = '#E9E0D1';

// Envelope outer body: rounded rectangle inside the padded SVG frame.
const BACK_PATH = `M${PAD_SVG + 12} ${PAD_SVG} H${PAD_SVG + BASE_EW - 12} A12 12 0 0 1 ${PAD_SVG + BASE_EW} ${PAD_SVG + 12} V${PAD_SVG + BASE_EH - 12} A12 12 0 0 1 ${PAD_SVG + BASE_EW - 12} ${PAD_SVG + BASE_EH} H${PAD_SVG + 12} A12 12 0 0 1 ${PAD_SVG} ${PAD_SVG + BASE_EH - 12} V${PAD_SVG + 12} A12 12 0 0 1 ${PAD_SVG + 12} ${PAD_SVG} Z`;

// Front V-shaped pocket hides the lower part of the letter.
const POCKET_TOP_DIP = PAD_SVG + 66;
const POCKET_MID_X = PAD_SVG + BASE_EW / 2;
const POCKET_PATH = [
  `M${PAD_SVG} ${PAD_SVG + 12}`,
  `Q${PAD_SVG} ${PAD_SVG + 4} ${PAD_SVG + 6} ${PAD_SVG + 8}`,
  `L${POCKET_MID_X - 8} ${POCKET_TOP_DIP - 5}`,
  `Q${POCKET_MID_X} ${POCKET_TOP_DIP} ${POCKET_MID_X + 8} ${POCKET_TOP_DIP - 5}`,
  `L${PAD_SVG + BASE_EW - 6} ${PAD_SVG + 8}`,
  `Q${PAD_SVG + BASE_EW} ${PAD_SVG + 4} ${PAD_SVG + BASE_EW} ${PAD_SVG + 12}`,
  `V${PAD_SVG + BASE_EH - 12}`,
  `A12 12 0 0 1 ${PAD_SVG + BASE_EW - 12} ${PAD_SVG + BASE_EH}`,
  `H${PAD_SVG + 12}`,
  `A12 12 0 0 1 ${PAD_SVG} ${PAD_SVG + BASE_EH - 12}`,
  'Z',
].join(' ');

// Closed flap hangs down from the top hinge edge (y = HINGE_Y) to y = FLAP_TIP.
const CLOSED_FLAP_PATH = [
  `M${PAD_SVG} ${HINGE_Y + 12}`,
  `A12 12 0 0 1 ${PAD_SVG + 12} ${HINGE_Y}`,
  `H${PAD_SVG + BASE_EW - 12}`,
  `A12 12 0 0 1 ${PAD_SVG + BASE_EW} ${HINGE_Y + 12}`,
  `L${POCKET_MID_X + 9} ${FLAP_TIP - 7}`,
  `Q${POCKET_MID_X} ${FLAP_TIP} ${POCKET_MID_X - 9} ${FLAP_TIP - 7}`,
  'Z',
].join(' ');

// Open flap mirrors the closed flap upward above the hinge edge (y = FLAP_H - HINGE_Y).
const OPEN_HINGE_Y = FLAP_H - HINGE_Y;
const OPEN_TIP_Y = FLAP_H - FLAP_TIP;
const OPEN_FLAP_PATH = [
  `M${PAD_SVG} ${OPEN_HINGE_Y - 6}`,
  `Q${PAD_SVG + 2} ${OPEN_HINGE_Y} ${PAD_SVG + 10} ${OPEN_HINGE_Y}`,
  `H${PAD_SVG + BASE_EW - 10}`,
  `Q${PAD_SVG + BASE_EW - 2} ${OPEN_HINGE_Y} ${PAD_SVG + BASE_EW} ${OPEN_HINGE_Y - 6}`,
  `L${POCKET_MID_X + 9} ${OPEN_TIP_Y + 7}`,
  `Q${POCKET_MID_X} ${OPEN_TIP_Y} ${POCKET_MID_X - 9} ${OPEN_TIP_Y + 7}`,
  'Z',
].join(' ');

function plainText(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(plainText).join('');
  if (node?.props?.children !== undefined) return plainText(node.props.children);
  return '';
}

export default function EmailVerified({ scene = SCENES.mist, title, text, onDone }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const still = useReducedMotion();
  const compact = height < 700;
  const envW = compact ? 160 : 222;
  const scale = envW / BASE_EW;
  const stroke = 2.5 / scale;

  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  const announcedRef = useRef(false);
  const openedAtRef = useRef(null);
  const autoTimerRef = useRef(null);
  const [readerOn, setReaderOn] = useState(Platform.OS === 'web' ? false : null);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    clearTimeout(autoTimerRef.current);
    onDoneRef.current?.();
  }, []);

  // Native-driver values only (transform and opacity).
  const bgOpacity = useState(() => new Animated.Value(0))[0];
  const envOpacity = useState(() => new Animated.Value(0))[0];
  const envScale = useState(() => new Animated.Value(0.8))[0];
  const envEnterProg = useState(() => new Animated.Value(0))[0];
  const closedFlap = useState(() => new Animated.Value(1))[0];
  const openFlap = useState(() => new Animated.Value(0))[0];
  const letterProg = useState(() => new Animated.Value(0))[0];
  const badgeScale = useState(() => new Animated.Value(0))[0];
  const tickProg = useState(() => new Animated.Value(0))[0];
  const glowProg = useState(() => new Animated.Value(0))[0];
  const spin = useState(() => new Animated.Value(0))[0];
  const copyProg = useState(() => new Animated.Value(0))[0];

  // Dismiss the keyboard and announce the result once when opened.
  useEffect(() => {
    if (openedAtRef.current === null) openedAtRef.current = Date.now();
    Keyboard.dismiss();
    if (!announcedRef.current) {
      announcedRef.current = true;
      const spoken = [plainText(title).trim(), plainText(text).trim()].filter(Boolean).join(' ');
      if (spoken) AccessibilityInfo.announceForAccessibility?.(spoken);
    }
  }, [title, text]);

  // Check whether a screen reader is active (skip web, where it always returns true).
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    let alive = true;
    AccessibilityInfo.isScreenReaderEnabled?.()
      .then((v) => {
        if (alive) setReaderOn(!!v);
      })
      .catch(() => {
        if (alive) setReaderOn(false);
      });
    const sub = AccessibilityInfo.addEventListener?.('screenReaderChanged', (v) => {
      if (alive) setReaderOn(!!v);
    });
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);

  // Auto-finish after 2600 ms (1800 ms with reduced motion), unless a screen reader is on.
  useEffect(() => {
    clearTimeout(autoTimerRef.current);
    if (readerOn !== false) return undefined;
    const total = still ? 1800 : 2600;
    const openedAt = openedAtRef.current ?? Date.now();
    const wait = Math.max(0, total - (Date.now() - openedAt));
    autoTimerRef.current = setTimeout(finish, wait);
    return () => clearTimeout(autoTimerRef.current);
  }, [readerOn, still, finish]);

  // Android hardware back dismisses immediately.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      finish();
      return true;
    });
    return () => sub.remove();
  }, [finish]);

  // Main entrance animation timeline.
  useEffect(() => {
    if (still) {
      envOpacity.setValue(1);
      envScale.setValue(1);
      envEnterProg.setValue(1);
      closedFlap.setValue(0);
      openFlap.setValue(1);
      letterProg.setValue(1);
      badgeScale.setValue(1);
      tickProg.setValue(1);
      glowProg.setValue(1);
      spin.setValue(0);
      copyProg.setValue(1);
      const fade = Animated.timing(bgOpacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      });
      fade.start();
      return () => fade.stop();
    }

    let spinLoop = null;
    const fadeIn = Animated.timing(bgOpacity, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    const envEnter = Animated.parallel([
      Animated.timing(envOpacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(envScale, {
        toValue: 1,
        friction: 7,
        tension: 140,
        useNativeDriver: true,
      }),
      Animated.timing(envEnterProg, {
        toValue: 1,
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    const flapOpen = Animated.sequence([
      Animated.delay(350),
      Animated.timing(closedFlap, {
        toValue: 0,
        duration: 150,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(openFlap, {
        toValue: 1,
        duration: 150,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    const letterRise = Animated.sequence([
      Animated.delay(650),
      Animated.timing(letterProg, {
        toValue: 1,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    const badgePop = Animated.sequence([
      Animated.delay(1000),
      Animated.spring(badgeScale, {
        toValue: 1,
        friction: 6,
        tension: 190,
        useNativeDriver: true,
      }),
    ]);
    const tickAppear = Animated.sequence([
      Animated.delay(1120),
      Animated.timing(tickProg, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    const glowIn = Animated.sequence([
      Animated.delay(900),
      Animated.timing(glowProg, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    const copyIn = Animated.sequence([
      Animated.delay(1000),
      Animated.timing(copyProg, {
        toValue: 1,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    const main = Animated.parallel([
      fadeIn,
      envEnter,
      flapOpen,
      letterRise,
      badgePop,
      tickAppear,
      glowIn,
      copyIn,
    ]);
    main.start();

    // Start slow continuous rotation after the rays finish fading in.
    const spinStart = setTimeout(() => {
      spinLoop = Animated.loop(
        Animated.timing(spin, {
          toValue: 1,
          duration: 40000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
      spinLoop.start();
    }, 1400);

    return () => {
      clearTimeout(spinStart);
      main.stop();
      spinLoop?.stop();
    };
  }, [
    still,
    bgOpacity,
    envOpacity,
    envScale,
    envEnterProg,
    closedFlap,
    openFlap,
    letterProg,
    badgeScale,
    tickProg,
    glowProg,
    spin,
    copyProg,
  ]);

  // Tapered rays: narrow at the envelope, wider and fainter outwards.
  const rays = useMemo(
    () =>
      Array.from({ length: RAY_COUNT }, (_, i) => {
        const outer = 218; // past where the colour fades out, so no ray ends in a hard edge
        const half = i % 2 === 0 ? 17 : 12;
        return { angle: (360 / RAY_COUNT) * i, d: `M${RAY_CENTER - 3} ${RAY_CENTER - 40} L${RAY_CENTER - half} ${RAY_CENTER - outer} H${RAY_CENTER + half} L${RAY_CENTER + 3} ${RAY_CENTER - 40} Z` };
      }),
    [],
  );

  // Scaled layer geometry so translateY flap pivots stay exact at both 190 px and 150 px.
  const stageW = STAGE_W * scale;
  const stageH = STAGE_H * scale;
  const envVbW = ENV_VB_W * scale;
  const envVbH = ENV_VB_H * scale;
  const flapH = FLAP_H * scale;
  const hingeOffset = HINGE_Y * scale;
  const letterW = LETTER_VB_W * scale;
  const letterH = LETTER_VB_H * scale;
  const raySize = RAY_SIZE * scale;

  const closedPivot = hingeOffset - flapH / 2;
  const openPivot = flapH / 2 - hingeOffset;

  const rayOpacity = scene.dark ? 0.34 : 0.6;
  const rayColor = scene.dark ? COLORS.apricot : COLORS.moon;
  const glowOpacity = scene.dark ? 0.4 : 0.75;

  const envY = envEnterProg.interpolate({
    inputRange: [0, 1],
    outputRange: [28 * scale, 0],
  });
  const badgeBox = BADGE_BOX * scale;
  const spinRotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const closedOpacity = closedFlap.interpolate({
    inputRange: [0, 0.02, 1],
    outputRange: [0, 1, 1],
    extrapolate: 'clamp',
  });
  const openOpacity = openFlap.interpolate({
    inputRange: [0, 0.02, 1],
    outputRange: [0, 1, 1],
    extrapolate: 'clamp',
  });
  const letterTranslateY = letterProg.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -LETTER_RISE * scale],
  });
  const badgeOpacity = badgeScale.interpolate({
    inputRange: [0, 0.15, 1],
    outputRange: [0, 1, 1],
    extrapolate: 'clamp',
  });
  const tickScale = tickProg.interpolate({
    inputRange: [0, 1],
    outputRange: [0.6, 1],
  });
  const glowScale = glowProg.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 1],
  });
  const copyTranslateY = copyProg.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });

  return (
    <Animated.View
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        styles.root,
        { backgroundColor: scene.sky0, opacity: bgOpacity },
      ]}
    >
      <StatusBar style={scene.dark ? 'light' : 'dark'} />
      <LinearGradient colors={scene.sky} locations={scene.loc} style={StyleSheet.absoluteFill} />

      <View
        style={[
          styles.inner,
          {
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 24,
            paddingHorizontal: PAD,
          },
        ]}
      >
        <View style={styles.center}>
          {/* Decorative envelope, glow, and rays: hidden from screen readers. */}
          <View
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            aria-hidden
            pointerEvents="none"
            style={{ width: stageW, height: stageH }}
          >
            {/* Soft round glow and 12 slow-turning rays behind the envelope. */}
            <Animated.View
              style={{
                position: 'absolute',
                left: (stageW - raySize) / 2,
                top: (ENV_TOP + 20) * scale - raySize / 2,
                width: raySize,
                height: raySize,
                opacity: glowProg,
                transform: [{ scale: glowScale }],
              }}
            >
              <Svg width={raySize} height={raySize} viewBox={`0 0 ${RAY_SIZE} ${RAY_SIZE}`}>
                <Defs>
                  <RadialGradient id="evGlow" gradientUnits="userSpaceOnUse" cx={RAY_CENTER} cy={RAY_CENTER} r={RAY_CENTER}>
                    <Stop offset="0" stopColor={COLORS.apricot} stopOpacity={glowOpacity} />
                    <Stop offset="0.45" stopColor={COLORS.apricot} stopOpacity={glowOpacity * 0.5} />
                    <Stop offset="1" stopColor={COLORS.apricot} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle cx={RAY_CENTER} cy={RAY_CENTER} r={RAY_CENTER} fill="url(#evGlow)" />
              </Svg>
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  still ? null : { transform: [{ rotate: spinRotate }] },
                ]}
              >
                <Svg width={raySize} height={raySize} viewBox={`0 0 ${RAY_SIZE} ${RAY_SIZE}`}>
                  <Defs>
                    <RadialGradient id="evRay" gradientUnits="userSpaceOnUse" cx={RAY_CENTER} cy={RAY_CENTER} r={RAY_CENTER}>
                      <Stop offset="0" stopColor={rayColor} stopOpacity={rayOpacity} />
                      <Stop offset="0.5" stopColor={rayColor} stopOpacity={rayOpacity * 0.7} />
                      <Stop offset="0.94" stopColor={rayColor} stopOpacity={0} />
                    </RadialGradient>
                  </Defs>
                  {rays.map((ray) => (
                    <G key={ray.angle} transform={`rotate(${ray.angle} ${RAY_CENTER} ${RAY_CENTER})`}>
                      <Path d={ray.d} fill="url(#evRay)" />
                    </G>
                  ))}
                </Svg>
              </Animated.View>
            </Animated.View>

            {/* Envelope layers in back-to-front order. */}
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: envOpacity,
                  transform: [{ translateY: envY }, { scale: envScale }],
                },
              ]}
            >
              {/* 1. Back of envelope */}
              <View style={{ position: 'absolute', left: ENV_LEFT * scale, top: ENV_TOP * scale, width: envVbW, height: envVbH }}>
                <Svg width={envVbW} height={envVbH} viewBox={`0 0 ${ENV_VB_W} ${ENV_VB_H}`}>
                  <Path
                    d={BACK_PATH}
                    fill={INNER_PAPER}
                    stroke={COLORS.night}
                    strokeWidth={stroke}
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>

              {/* 2. Open flap (behind the letter, pivots upward around its bottom hinge edge). */}
              <Animated.View
                style={{
                  position: 'absolute',
                  left: ENV_LEFT * scale,
                  top: (ENV_TOP - FLAP_H + HINGE_Y * 2) * scale,
                  width: envVbW,
                  height: flapH,
                  opacity: openOpacity,
                  transform: [
                    { translateY: openPivot },
                    { scaleY: openFlap },
                    { translateY: -openPivot },
                  ],
                }}
              >
                <Svg width={envVbW} height={flapH} viewBox={`0 0 ${ENV_VB_W} ${FLAP_H}`}>
                  <Path
                    d={OPEN_FLAP_PATH}
                    fill={INNER_PAPER}
                    stroke={COLORS.night}
                    strokeWidth={stroke}
                    strokeLinejoin="round"
                  />
                </Svg>
              </Animated.View>

              {/* 3. Letter with apricot badge and night tick */}
              <Animated.View
                style={{
                  position: 'absolute',
                  left: (STAGE_W - LETTER_VB_W) / 2 * scale,
                  top: (ENV_TOP + LETTER_REST_TOP - PAD_SVG) * scale,
                  width: letterW,
                  height: letterH,
                  transform: [{ translateY: letterTranslateY }],
                }}
              >
                <Svg width={letterW} height={letterH} viewBox={`0 0 ${LETTER_VB_W} ${LETTER_VB_H}`}>
                  <Rect
                    x={PAD_SVG}
                    y={PAD_SVG}
                    width={LETTER_W}
                    height={LETTER_H}
                    rx={8}
                    fill={COLORS.moon}
                    stroke={COLORS.night}
                    strokeWidth={stroke}
                    strokeLinejoin="round"
                  />
                  {/* Short lines positioned so they stay above the pocket V cutout. */}
                  <Rect
                    x={BADGE_CX - 23}
                    y={PAD_SVG + 70}
                    width={46}
                    height={4.5}
                    rx={2.25}
                    fill={COLORS.night}
                    fillOpacity={0.18}
                  />
                  <Rect
                    x={BADGE_CX - 15}
                    y={PAD_SVG + 80}
                    width={30}
                    height={4.5}
                    rx={2.25}
                    fill={COLORS.night}
                    fillOpacity={0.18}
                  />
                </Svg>

                {/* Apricot badge centered in its own box so scale pops in place */}
                <Animated.View
                  style={{
                    position: 'absolute',
                    left: (BADGE_CX - BADGE_MID) * scale,
                    top: (BADGE_CY - BADGE_MID) * scale,
                    width: badgeBox,
                    height: badgeBox,
                    opacity: badgeOpacity,
                    transform: [{ scale: badgeScale }],
                  }}
                >
                  <Svg width={badgeBox} height={badgeBox} viewBox={`0 0 ${BADGE_BOX} ${BADGE_BOX}`}>
                    <Circle
                      cx={BADGE_MID}
                      cy={BADGE_MID}
                      r={BADGE_R}
                      fill={COLORS.apricot}
                      stroke={COLORS.night}
                      strokeWidth={stroke}
                    />
                  </Svg>
                </Animated.View>

                {/* Night tick centered inside badge */}
                <Animated.View
                  style={{
                    position: 'absolute',
                    left: (BADGE_CX - BADGE_MID) * scale,
                    top: (BADGE_CY - BADGE_MID) * scale,
                    width: badgeBox,
                    height: badgeBox,
                    opacity: tickProg,
                    transform: [{ scale: tickScale }],
                  }}
                >
                  <Svg width={badgeBox} height={badgeBox} viewBox={`0 0 ${BADGE_BOX} ${BADGE_BOX}`}>
                    <Path
                      d={`M${BADGE_MID - 9} ${BADGE_MID + 0.5} L${BADGE_MID - 2.5} ${BADGE_MID + 7} L${BADGE_MID + 9.5} ${BADGE_MID - 6.5}`}
                      fill="none"
                      stroke={COLORS.night}
                      strokeWidth={stroke * 1.35}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </Animated.View>
              </Animated.View>

              {/* 4. Front V-shaped pocket */}
              <View style={{ position: 'absolute', left: ENV_LEFT * scale, top: ENV_TOP * scale, width: envVbW, height: envVbH }}>
                <Svg width={envVbW} height={envVbH} viewBox={`0 0 ${ENV_VB_W} ${ENV_VB_H}`}>
                  <Path
                    d={POCKET_PATH}
                    fill={COLORS.moon}
                    stroke={COLORS.night}
                    strokeWidth={stroke}
                    strokeLinejoin="round"
                  />
                  {/* Quiet inner fold creases. */}
                  <Path
                    d={`M${PAD_SVG + 8} ${PAD_SVG + BASE_EH - 7} L${POCKET_MID_X - 24} ${POCKET_TOP_DIP - 10} M${PAD_SVG + BASE_EW - 8} ${PAD_SVG + BASE_EH - 7} L${POCKET_MID_X + 24} ${POCKET_TOP_DIP - 10}`}
                    fill="none"
                    stroke={COLORS.night}
                    strokeOpacity={0.18}
                    strokeWidth={stroke * 0.72}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>

              {/* 5. Closed flap (in front, pivots upward around its top hinge edge). */}
              <Animated.View
                style={{
                  position: 'absolute',
                  left: ENV_LEFT * scale,
                  top: ENV_TOP * scale,
                  width: envVbW,
                  height: flapH,
                  opacity: closedOpacity,
                  transform: [
                    { translateY: closedPivot },
                    { scaleY: closedFlap },
                    { translateY: -closedPivot },
                  ],
                }}
              >
                <Svg width={envVbW} height={flapH} viewBox={`0 0 ${ENV_VB_W} ${FLAP_H}`}>
                  <Path
                    d={CLOSED_FLAP_PATH}
                    fill={COLORS.moon}
                    stroke={COLORS.night}
                    strokeWidth={stroke}
                    strokeLinejoin="round"
                  />
                </Svg>
              </Animated.View>
            </Animated.View>
          </View>

          {/* Title and supporting copy */}
          <Animated.View
            style={[
              styles.copy,
              {
                marginTop: compact ? 10 : 18,
                opacity: copyProg,
                transform: [{ translateY: copyTranslateY }],
              },
            ]}
          >
            <Poster size={compact ? 'd2' : 'd1'} color={scene.fg} style={styles.centerText}>
              {title}
            </Poster>
            {text ? (
              <Small color={scene.fg2} style={styles.subText}>
                {text}
              </Small>
            ) : null}
          </Animated.View>
        </View>

        <Animated.View
          style={{
            opacity: copyProg,
            transform: [{ translateY: copyTranslateY }],
          }}
        >
          <Pill scene={scene} title="Done" onPress={finish} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    zIndex: 50,
    elevation: 50,
  },
  inner: {
    flex: 1,
    justifyContent: 'space-between',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    alignItems: 'center',
    maxWidth: 320,
  },
  centerText: {
    textAlign: 'center',
  },
  subText: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    textAlign: 'center',
  },
});
