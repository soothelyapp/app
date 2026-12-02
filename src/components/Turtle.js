import { memo, useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

// The original Soothely turtle, cut from the brand mockup. It is the brand mark,
// so it stays the same in every theme. To use a sharper master later, replace
// assets/turtle.png with the same aspect ratio.
const SRC = require('../../assets/turtle.png');
const RATIO = 348 / 567;

// `animate` runs a slow 4.4s breathing scale. Used only where breathing is the
// point of the screen (splash, audio journey, affirmations), never as decoration.
function Turtle({ size = 140, animate = false }) {
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animate) return;
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 2200, easing: ease, useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 2200, easing: ease, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      breathe.setValue(0);
    };
  }, [animate]);

  const scale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });

  return (
    <Animated.Image
      source={SRC}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="Soothely turtle"
      style={{ width: size, height: size * RATIO, transform: [{ scale }], transformOrigin: '50% 85%' }}
    />
  );
}

export default memo(Turtle);
