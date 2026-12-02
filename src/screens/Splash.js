import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Turtle from '../components/Turtle';
import { Hills } from '../components/ui';
import { type, useTheme } from '../theme';

const WORDS = ['Pause.', 'Breathe.', 'Restore.'];

// Calm, slow splash: a breathing halo behind the sleepy turtle, the wordmark rises,
// then "Pause. Breathe. Restore." fades in word by word before handing off.
export default function Splash({ onDone }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const halo = useRef(new Animated.Value(0)).current;
  const turtle = useRef(new Animated.Value(0)).current;
  const title = useRef(new Animated.Value(0)).current;
  const words = useRef(WORDS.map(() => new Animated.Value(0))).current;
  const out = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    const haloLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(halo, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    haloLoop.start();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      haloLoop.stop();
      onDone();
    };
    Animated.sequence([
      Animated.spring(turtle, { toValue: 1, speed: 6, bounciness: 7, useNativeDriver: true }),
      Animated.timing(title, { toValue: 1, duration: 600, easing: ease, useNativeDriver: true }),
      Animated.stagger(260, words.map((w) => Animated.timing(w, { toValue: 1, duration: 500, easing: ease, useNativeDriver: true }))),
      Animated.delay(900),
      Animated.timing(out, { toValue: 0, duration: 450, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => finish());
    // Safety net: if the animation stalls (app hidden while it plays), never trap anyone on the splash.
    const fallback = setTimeout(() => finish(), 6000);
    return () => {
      clearTimeout(fallback);
      haloLoop.stop();
    };
  }, []);

  const ring = (k) => ({
    opacity: halo.interpolate({ inputRange: [0, 1], outputRange: [0.35 / k, 0.75 / k] }),
    transform: [{ scale: halo.interpolate({ inputRange: [0, 1], outputRange: [0.9 + k * 0.08, 1 + k * 0.12] }) }],
  });
  const rise = (v, d = 16) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [d, 0] }) }] });
  const t = Math.min(width * 0.62, 260);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: out }]}>
      <LinearGradient colors={c.splash} style={styles.fill}>
        <Hills height={170} />
        <View style={styles.center}>
          <View style={{ alignItems: 'center', justifyContent: 'center', width: t * 1.5, height: t * 1.1 }}>
            {[1, 2, 3].map((k) => (
              <Animated.View
                key={k}
                style={[styles.halo, { width: t * (0.7 + k * 0.25), height: t * (0.7 + k * 0.25), borderRadius: t, backgroundColor: c.accentSoft }, ring(k)]}
              />
            ))}
            <Animated.View style={{ opacity: turtle, transform: [{ scale: turtle.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }}>
              <Turtle size={t} animate />
            </Animated.View>
          </View>

          <Animated.Text style={[type.hero, { color: c.text, marginTop: 8 }, rise(title)]}>Soothely</Animated.Text>
          <Animated.Text style={[type.title3, { color: c.secondary, fontWeight: '500', marginTop: 6 }, rise(title, 10)]}>
            Your instant guide to calm.
          </Animated.Text>
          <View style={styles.words}>
            {WORDS.map((w, i) => (
              <Animated.Text key={w} style={[type.callout, { color: c.accent, fontWeight: '600' }, rise(words[i], 8)]}>
                {w}
              </Animated.Text>
            ))}
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  halo: { position: 'absolute' },
  words: { flexDirection: 'row', gap: 8, marginTop: 22 },
});
