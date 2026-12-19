import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Sea from '../components/Sea';
import Sooth from '../components/Sooth';
import { FONT, SCENES } from '../theme';

// F1. Night sky with stars over a flat sea. Soothe rises out of the water, then the
// wordmark and "your instant guide to calm". Moves on after about two and a half seconds.
// It cross-fades into the next screen only once that screen is drawn, so there is no flash.
export default function Splash({ onDone, leaving, onGone }) {
  const { height } = useWindowDimensions();
  const rise = useState(() => new Animated.Value(0))[0];
  const name = useState(() => new Animated.Value(0))[0];
  const tag = useState(() => new Animated.Value(0))[0];
  const out = useState(() => new Animated.Value(1))[0];
  const S = SCENES.night;

  useEffect(() => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onDone();
    };
    const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
    Animated.sequence([
      Animated.timing(rise, { toValue: 1, duration: 1400, easing: ease, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(name, { toValue: 1, duration: 700, easing: ease, useNativeDriver: true }),
        Animated.sequence([Animated.delay(250), Animated.timing(tag, { toValue: 1, duration: 700, easing: ease, useNativeDriver: true })]),
      ]),
      Animated.delay(800),
    ]).start(() => finish());
    // Never trap anyone on the splash if the animation stalls (app hidden while it plays).
    const fallback = setTimeout(finish, 6000);
    return () => clearTimeout(fallback);
  }, []);

  // Once the next screen is ready underneath, the whole splash cross-fades into it
  // while Soothe drifts up and away, so the move into welcome or home is seamless.
  useEffect(() => {
    if (!leaving) return;
    Animated.timing(out, { toValue: 0, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(() => onGone?.());
  }, [leaving]); // eslint-disable-line react-hooks/exhaustive-deps

  const fade = (v, d) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [d, 0] }) }] });

  return (
    <Animated.View pointerEvents={leaving ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, { backgroundColor: S.sky0, opacity: out }]}>
      <StatusBar style="light" />
      <Sea scene={S} base={560} amp={6} freq={1.3} speed={0.8} stars />
      <Animated.View style={[styles.center, { paddingTop: height * (250 / 780), transform: [{ translateY: out.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] }]}>
        <Animated.View style={fade(rise, 60)}>
          <Sooth size={150} swim face="calm" />
        </Animated.View>
        <Animated.Text style={[styles.name, fade(name, 12)]}>soothely</Animated.Text>
        <Animated.Text style={[styles.tag, fade(tag, 8)]}>your instant guide to calm</Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center' },
  // Full width + centred: Android clips the last letter of tight, shrink-wrapped text.
  name: { alignSelf: 'stretch', textAlign: 'center', fontFamily: FONT.bold, fontSize: 56, lineHeight: 64, letterSpacing: -2.2, color: '#F7F1E5', marginTop: 18 },
  tag: { alignSelf: 'stretch', textAlign: 'center', fontFamily: FONT.light, fontSize: 18, color: '#B4BECC', marginTop: 6 },
});
