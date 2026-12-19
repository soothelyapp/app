import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// True when the OS asks for reduced motion: waves stop and Soothe stays still.
export function useReducedMotion() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => live && setOn(!!v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => setOn(!!v));
    return () => {
      live = false;
      sub?.remove?.();
    };
  }, []);
  return on;
}
