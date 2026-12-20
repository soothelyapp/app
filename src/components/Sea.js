import { memo, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import Sooth from './Sooth';
import { useReducedMotion } from './motion';

/*
  The sea engine from brand/app-v1.1/index.html, ported without Reanimated.
  Everything is in the design's 360 x 780 frame and scaled to the screen.
  Waves are drawn once over two screen widths with a whole number of cycles per width,
  then slid left with the native driver and looped, so nothing is recomputed per frame.
  Soothe rides the crest: its bob and tilt are interpolations of the same loop value.
*/
const W = 360;
const H = 780;
const DEEP = 1.7; // paths reach below the screen so the sea can rise (breathe)
const LAYERS = [[0, 0, 1], [-12, 1.3, 0.5], [18, 2.4, 0.45]]; // [base offset, phase, amp factor]

function waveY(x, c, k) {
  const [o, ph, a] = LAYERS[k];
  const w = (Math.PI * 2 * x) / W;
  return c.base + o + c.amp * a * Math.sin(w * c.f + ph) + c.amp * a * 0.3 * Math.sin(w * c.f * 2 + ph * 2);
}
function seaPath(c, k) {
  let d = `M0 ${H * DEEP} `;
  for (let x = 0; x <= 2 * W; x += 6) d += `L${x} ${waveY(x, c, k).toFixed(1)} `;
  return `${d}L${2 * W} ${H * DEEP}Z`;
}
function crestPath(c) {
  let d = '';
  for (let x = 0; x <= 2 * W; x += 6) d += `${x ? 'L' : 'M'}${x} ${waveY(x, c, 0).toFixed(1)} `;
  return d;
}

// Deterministic star field (same seed maths as the design).
function makeStars(n, maxY) {
  let s = 7;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  return Array.from({ length: n }, () => ({ left: r() * 100, top: r() * Math.max(60, maxY), o: 0.3 + r() * 0.7 }));
}

function Sea({
  scene,
  base = 560,
  amp = 6,
  freq = 1.3,
  speed = 0.8,
  stars = false,
  turtle = false,
  face = 'open',
  tx = 180,
  front = 0.92,
  baseMs = 1200,
  behind = null,
  sky = true,
}) {
  const win = useWindowDimensions();
  const [size, setSize] = useState({ w: win.width, h: win.height });
  const still = useReducedMotion();
  const sx = size.w / W;
  const sy = size.h / H;

  // Whole cycles per width so the slide loops without a seam.
  const f = Math.max(1, Math.round(freq));
  // Coarse steps above 4 px so a calming sea redraws (and re-links Soothe) rarely.
  const a = amp > 4 ? Math.round(amp / 2) * 2 : Math.round(amp * 2) / 2;
  const base0 = useState(base)[0];
  const c = useMemo(() => ({ base: base0, amp: a, f }), [base0, a, f]);
  const paths = useMemo(() => [seaPath(c, 0), seaPath(c, 1), seaPath(c, 2), crestPath(c)], [c]);

  // Loop: 0 -> 1 slides the waves one screen width.
  const t = useState(() => new Animated.Value(0))[0];
  // Speed is quantised so a calming sea only restarts its loop a few times, and each
  // restart carries on from the current phase so the water never jumps.
  const dur = Math.round(Math.max(2000, ((Math.PI * 2 * f) / Math.max(0.2, speed)) * 1000) / 250) * 250;
  useEffect(() => {
    if (still) {
      t.setValue(0);
      return undefined;
    }
    let alive = true;
    let loop = null;
    t.stopAnimation((v) => {
      if (!alive) return;
      const from = v >= 1 ? 0 : v;
      t.setValue(from);
      Animated.timing(t, { toValue: 1, duration: Math.max(1, (1 - from) * dur), easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
        if (!finished || !alive) return;
        t.setValue(0);
        loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }));
        loop.start();
      });
    });
    return () => {
      alive = false;
      loop?.stop();
      t.stopAnimation();
    };
  }, [dur, still, t]);

  // Soothe's own life: a slow breath (4.4 s), a small paddle, and a ripple at the waterline.
  const life = useState(() => new Animated.Value(0))[0];
  const ripple = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (!turtle || still) {
      life.setValue(0);
      ripple.setValue(0);
      return undefined;
    }
    const ease = Easing.inOut(Easing.sin);
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(life, { toValue: 1, duration: 2200, easing: ease, useNativeDriver: true }),
        Animated.timing(life, { toValue: 0, duration: 2200, easing: ease, useNativeDriver: true }),
      ]),
    );
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(ripple, { toValue: 1, duration: 2600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.delay(1200),
      ]),
    );
    a.start();
    b.start();
    return () => {
      a.stop();
      b.stop();
    };
  }, [turtle, still, life, ripple]);

  // Sea level: animates when `base` changes (the breathing tide, the check-in).
  const lift = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.timing(lift, { toValue: (base - base0) * sy, duration: still ? 0 : baseMs, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start();
  }, [base, base0, sy, baseMs, still, lift]);

  const slide = t.interpolate({ inputRange: [0, 1], outputRange: [0, -size.w] });

  // Soothe on the crest at x = tx: the wave under it is the function at tx + p * W.
  const ride = useMemo(() => {
    if (!turtle) return null;
    const N = 24;
    const inputRange = [], ys = [], rot = [];
    for (let i = 0; i <= N; i++) {
      const p = i / N;
      const x = tx + p * W;
      const y = waveY(x, c, 0);
      const y2 = waveY(x + 8, c, 0);
      inputRange.push(p);
      // The wave y scales with sy, while Soothe (tw = 120 * sx) and its ripple (top: 58 * sx - 5)
      // scale with sx; offset by 58 * sx so the full turtle stays above the crest in shorter heroes.
      ys.push(y * sy - 58 * sx);
      // Follow the slope gently: a real turtle rides a swell, it doesn't nose-dive into it.
      rot.push(`${Math.max(-7, Math.min(7, ((Math.atan2(y2 - y, 8) * 180) / Math.PI) * 0.35)).toFixed(1)}deg`);
    }
    return {
      y: t.interpolate({ inputRange, outputRange: ys }),
      r: t.interpolate({ inputRange, outputRange: rot }),
    };
  }, [turtle, tx, c, sx, sy, t]);

  const starList = useMemo(() => (stars && scene.dark ? makeStars(26, base0 - 40) : []), [stars, scene.dark, base0]);
  const svgStyle = { position: 'absolute', left: 0, top: 0, width: size.w * 2, height: size.h * DEEP };
  const vb = `0 0 ${2 * W} ${H * DEEP}`;
  const tw = 120 * sx;

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width && height && (width !== size.w || height !== size.h)) setSize({ w: width, h: height });
      }}
    >
      {sky ? <LinearGradient colors={scene.sky} locations={scene.loc} style={StyleSheet.absoluteFill} /> : null}
      {starList.map((s, i) => (
        <View key={i} style={{ position: 'absolute', left: `${s.left}%`, top: s.top * sy, width: 2, height: 2, borderRadius: 1, backgroundColor: '#FFFFFF', opacity: s.o }} />
      ))}
      {behind}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: lift }] }]}>
        <Animated.View style={{ ...svgStyle, transform: [{ translateX: slide }] }}>
          <Svg width={size.w * 2} height={size.h * DEEP} viewBox={vb} preserveAspectRatio="none">
            <Path d={paths[1]} fill={scene.sea[0]} />
            <Path d={paths[0]} fill={scene.sea[1]} />
            <Path d={paths[3]} fill="none" stroke={scene.dark ? '#F7F1E5' : '#FFFFFF'} strokeOpacity={scene.dark ? 0.28 : 0.55} strokeWidth={1.4} />
          </Svg>
        </Animated.View>
        {ride ? (
          <Animated.View style={{ position: 'absolute', left: (tx - 60) * sx, top: 0, width: tw, transform: [{ translateY: ride.y }, { rotate: ride.r }] }}>
            <Animated.View
              style={{
                position: 'absolute',
                left: tw * 0.05,
                top: 58 * sx - 5,
                width: tw * 0.9,
                height: 10,
                borderRadius: tw,
                borderWidth: 1.2,
                borderColor: scene.dark ? 'rgba(247,241,229,0.5)' : 'rgba(255,255,255,0.8)',
                opacity: ripple.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.6, 0] }),
                transform: [{ scaleX: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.5] }) }, { scaleY: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.8] }) }],
              }}
            />
            <Animated.View
              style={{
                transformOrigin: '50% 82%',
                transform: [
                  { scale: life.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) },
                  { rotate: life.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-1.5deg', '1deg', '-1.5deg'] }) },
                ],
              }}
            >
              <Sooth size={tw} swim face={face} />
            </Animated.View>
          </Animated.View>
        ) : null}
        <Animated.View style={{ ...svgStyle, transform: [{ translateX: slide }] }}>
          <Svg width={size.w * 2} height={size.h * DEEP} viewBox={vb} preserveAspectRatio="none">
            <Path d={paths[2]} fill={scene.sea[2]} fillOpacity={front} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

export default memo(Sea);

// Small squiggle used for check-in moods, the week as water, and the active nav tab.
export function squigPath(amp, w = 54, h = 20, f = 2) {
  let d = '';
  for (let x = 0; x <= w; x += 2) d += `${x ? 'L' : 'M'}${x} ${(h / 2 + Math.min(amp / 3, h / 2 - 2) * Math.sin((x / w) * Math.PI * 2 * f)).toFixed(2)} `;
  return d;
}

export function Squig({ amp, color, w = 54, h = 20, f = 2, width, height, opacity = 1, strokeWidth = 1.6 }) {
  return (
    <Svg width={width ?? w} height={height ?? h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ opacity }}>
      <Path d={squigPath(amp, w, h, f)} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}
