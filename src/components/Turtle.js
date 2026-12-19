import { memo, useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import Sooth from './Sooth';
import { useReducedMotion } from './motion';

// Kept for older screens: now draws the v1.1 Soothe mark (replaces assets/turtle.png).
// `animate` runs a slow 4.4 s breathing scale, off when the OS asks for reduced motion.
function Turtle({ size = 140, animate = false }) {
  const breathe = useState(() => new Animated.Value(0))[0];
  const still = useReducedMotion();

  useEffect(() => {
    if (!animate || still) return undefined;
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
  }, [animate, still, breathe]);

  const scale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Sooth size={size} />
    </Animated.View>
  );
}

export default memo(Turtle);
