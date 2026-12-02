import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Sea from '../components/Sea';
import Sooth from '../components/Sooth';
import { FONT, SCENES } from '../theme';

// F1. Night sky with stars over a flat sea. Sooth rises out of the water, then the
// wordmark and "your instant guide to calm". Moves on after about two and a half seconds.
// The night scene never fades out, so the app opens with no light flash in between.
export default function Splash({ onDone }) {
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
      Animated.delay(700),
      Animated.timing(out, { toValue: 0, duration: 400, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => finish());
    // Never trap anyone on the splash if the animation stalls (app hidden while it plays).
    const fallback = setTimeout(finish, 6000);
    return () => clearTimeout(fallback);
  }, []);

  const fade = (v, d) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [d, 0] }) }] });

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: S.sky0 }]}>
      <StatusBar style="light" />
      <Sea scene={S} base={560} amp={6} freq={1.3} speed={0.8} stars />
      {/* Only the mark and words fade at the end; the night sea stays, so nothing flashes. */}
      <Animated.View style={[styles.center, { paddingTop: height * (250 / 780), opacity: out }]}>
        <Animated.View style={fade(rise, 60)}>
          <Sooth size={150} swim />
        </Animated.View>
        <Animated.Text style={[styles.name, fade(name, 12)]}>soothely</Animated.Text>
        <Animated.Text style={[styles.tag, fade(tag, 8)]}>your instant guide to calm</Animated.Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 56, lineHeight: 60, letterSpacing: -2.8, color: '#F7F1E5', marginTop: 18 },
  tag: { fontFamily: FONT.light, fontSize: 18, color: '#B4BECC', marginTop: 6 },
});
