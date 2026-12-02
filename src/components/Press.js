import { useState } from 'react';
import { Animated, Pressable } from 'react-native';
import * as Haptics from 'expo-haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Pressable that eases down slightly under the finger, like iOS cards and buttons.
// Scale runs on the native thread, so it stays smooth even while JS is busy.
export default function Press({ children, onPress, style, scaleTo = 0.97, haptic = false, disabled, ...rest }) {
  const scale = useState(() => new Animated.Value(1))[0];
  const to = (v) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 0 }).start();

  return (
    <AnimatedPressable
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onPress={(e) => {
        if (haptic) Haptics.selectionAsync();
        onPress?.(e);
      }}
      disabled={disabled}
      style={[style, { transform: [{ scale }] }]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
