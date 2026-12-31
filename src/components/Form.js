import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Press from './Press';
import { useReducedMotion } from './motion';
import { radius, type, useTheme } from '../theme';
import { isStatic } from '../api';
import { DEMO_CODE } from '../mockApi';

// Labelled text field. `secure` adds a show/hide eye.
export function Field({ label, icon, value, onChangeText, secure, error, hint, ...rest }) {
  const { c } = useTheme();
  const [hidden, setHidden] = useState(true);
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={[type.footnote, { color: c.secondary, fontWeight: '600', marginBottom: 6, marginLeft: 2 }]}>{label}</Text> : null}
      <View style={[styles.field, { backgroundColor: c.card, borderColor: error ? c.danger : focus ? c.accent : c.separator }]}>
        {icon ? <Ionicons name={icon} size={19} color={c.tertiary} /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secure && hidden}
          placeholderTextColor={c.tertiary}
          selectionColor={c.accent}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          autoCapitalize="none"
          autoCorrect={false}
          style={[type.body, { flex: 1, color: c.text, height: '100%' }]}
          {...rest}
        />
        {secure ? (
          <Press onPress={() => setHidden(!hidden)} hitSlop={10} accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={c.secondary} />
          </Press>
        ) : null}
      </View>
      {error ? <Text style={[type.footnote, { color: c.danger, marginTop: 5, marginLeft: 2 }]}>{error}</Text> : null}
      {!error && hint ? <Text style={[type.footnote, { color: c.tertiary, marginTop: 5, marginLeft: 2 }]}>{hint}</Text> : null}
    </View>
  );
}

const CODE_LEN = 6;

// Six-digit code: one input, drawn as six animated boxes.
export function CodeInput({ value, onChangeText, error, autoFocus = true, status = 'idle' }) {
  const { c } = useTheme();
  const still = useReducedMotion();
  const successColor = c.success || c.accent;
  const digits = value.padEnd(CODE_LEN, ' ').slice(0, CODE_LEN).split('');
  const [focused, setFocused] = useState(false);

  // Keep native-driver values (transform/opacity) separate from JS-driver color values.
  const mount = useState(() => Array.from({ length: CODE_LEN }, () => new Animated.Value(0)))[0];
  const wave = useState(() => Array.from({ length: CODE_LEN }, () => new Animated.Value(0)))[0];
  const bump = useState(() => Array.from({ length: CODE_LEN }, () => new Animated.Value(0)))[0];
  const digitPop = useState(() => Array.from({ length: CODE_LEN }, (_, i) => new Animated.Value(i < value.length ? 1 : 0)))[0];
  const fill = useState(() => Array.from({ length: CODE_LEN }, () => new Animated.Value(0)))[0];
  const caret = useState(() => new Animated.Value(1))[0];
  const shake = useState(() => new Animated.Value(0))[0];
  const tick = useState(() => new Animated.Value(0))[0];

  const prevValueRef = useRef(value);
  const prevErrorRef = useRef(error);
  const announcedRef = useRef(false);

  const boxTranslateY = useMemo(
    () =>
      mount.map((m, i) =>
        Animated.add(
          m.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }),
          wave[i].interpolate({ inputRange: [0, 1], outputRange: [0, -5] }),
        ),
      ),
    [mount, wave],
  );

  // Mount entrance: six boxes rise and fade in, 45 ms apart, 260 ms each.
  useEffect(() => {
    if (still) {
      mount.forEach((m) => m.setValue(1));
      return undefined;
    }
    const anim = Animated.stagger(
      45,
      mount.map((m) =>
        Animated.timing(m, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ),
    );
    anim.start();
    return () => anim.stop();
  }, [mount, still]);

  // Soft blinking caret inside the active empty box.
  const showCaret = focused && status === 'idle' && value.length < CODE_LEN;
  useEffect(() => {
    if (!showCaret || still) {
      caret.setValue(1);
      return undefined;
    }
    caret.setValue(1);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(caret, { toValue: 0.15, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(caret, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [showCaret, still, caret]);

  // Typing pops the digit in with a small box bump; paste/autofill fills left to right, 45 ms apart.
  useEffect(() => {
    const prev = prevValueRef.current;
    prevValueRef.current = value;
    if (value === prev) return undefined;

    if (value.length < prev.length) {
      for (let i = value.length; i < CODE_LEN; i++) {
        digitPop[i].setValue(0);
        bump[i].setValue(0);
      }
      return undefined;
    }

    const indices = [];
    if (value.length > prev.length) {
      for (let i = prev.length; i < value.length; i++) indices.push(i);
    } else {
      for (let i = 0; i < CODE_LEN; i++) if (value[i] !== prev[i]) indices.push(i);
    }
    if (!indices.length) return undefined;

    if (still) {
      indices.forEach((i) => {
        digitPop[i].setValue(1);
        bump[i].setValue(0);
      });
      return undefined;
    }

    const anims = indices.map((i, k) => {
      digitPop[i].setValue(0);
      bump[i].setValue(0);
      const run = Animated.parallel([
        Animated.spring(digitPop[i], { toValue: 1, friction: 6, tension: 210, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(bump[i], { toValue: 1, duration: 85, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(bump[i], { toValue: 0, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        ]),
      ]);
      return k > 0 ? Animated.sequence([Animated.delay(k * 45), run]) : run;
    });
    // Not stopped when the next digit arrives: fast typing would freeze the last digit half grown.
    Animated.parallel(anims).start();
    return undefined;
  }, [value, still, digitPop, bump]);
  useEffect(() => () => [...digitPop, ...bump].forEach((v) => v.stopAnimation()), [digitPop, bump]);

  // Checking wave: gentle lift across the six boxes in a loop.
  useEffect(() => {
    if (status === 'checking' && !still) {
      const loop = Animated.loop(
        Animated.stagger(
          85,
          wave.map((w) =>
            Animated.sequence([
              Animated.timing(w, { toValue: 1, duration: 240, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
              Animated.timing(w, { toValue: 0, duration: 240, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            ]),
          ),
        ),
      );
      loop.start();
      return () => loop.stop();
    }
    if (still) {
      wave.forEach((w) => w.setValue(0));
      return undefined;
    }
    const settle = Animated.parallel(
      wave.map((w) => Animated.timing(w, { toValue: 0, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true })),
    );
    settle.start();
    return () => settle.stop();
  }, [status, still, wave]);

  // Error shake: once left and right (~350 ms) on each new error value.
  useEffect(() => {
    const prevErr = prevErrorRef.current;
    prevErrorRef.current = error;
    if (!error || error === prevErr || still) {
      if (still) shake.setValue(0);
      return undefined;
    }
    shake.setValue(0);
    const anim = Animated.sequence([
      Animated.timing(shake, { toValue: -9, duration: 55, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 9, duration: 75, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -6, duration: 70, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 6, duration: 65, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -2, duration: 45, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 40, easing: Easing.linear, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [error, still, shake]);

  // Success: boxes turn the accent colour 50 ms apart, then a tick appears (~650 ms total).
  useEffect(() => {
    if (status !== 'success') {
      announcedRef.current = false;
      fill.forEach((f) => f.setValue(0));
      tick.setValue(0);
      return undefined;
    }
    if (!announcedRef.current) {
      announcedRef.current = true;
      AccessibilityInfo.announceForAccessibility?.('Code accepted');
    }
    if (still) {
      fill.forEach((f) => f.setValue(1));
      tick.setValue(0);
      const fade = Animated.timing(tick, { toValue: 1, duration: 160, useNativeDriver: true });
      fade.start();
      return () => fade.stop();
    }
    fill.forEach((f) => f.setValue(0));
    tick.setValue(0);
    const colorWave = Animated.stagger(
      50,
      fill.map((f) =>
        Animated.timing(f, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      ),
    );
    const tickPop = Animated.sequence([
      Animated.delay(410),
      Animated.spring(tick, { toValue: 1, friction: 6, tension: 180, useNativeDriver: true }),
    ]);
    colorWave.start();
    tickPop.start();
    return () => {
      colorWave.stop();
      tickPop.stop();
    };
  }, [status, still, fill, tick]);

  return (
    <View style={{ marginBottom: 6 }}>
      <View>
        <Animated.View style={[styles.codeRow, { transform: [{ translateX: shake }] }]} pointerEvents="none">
          {digits.map((d, i) => {
            const active = i === Math.min(value.length, CODE_LEN - 1);
            const char = d.trim();
            const isCaret = showCaret && i === value.length && !char;
            const baseBorder = error ? c.danger : active ? c.accent : c.separator;
            const bgColor = fill[i].interpolate({ inputRange: [0, 1], outputRange: [c.card, successColor] });
            const borderColor = fill[i].interpolate({ inputRange: [0, 1], outputRange: [baseBorder, successColor] });
            const textColor = fill[i].interpolate({ inputRange: [0, 1], outputRange: [c.text, c.onAccent] });
            return (
              <Animated.View
                key={i}
                style={{
                  opacity: mount[i],
                  transform: [
                    { translateY: boxTranslateY[i] },
                    { scale: bump[i].interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) },
                  ],
                }}
              >
                <Animated.View style={[styles.codeBox, { backgroundColor: bgColor, borderColor }]}>
                  {char ? (
                    <Animated.View
                      style={{
                        opacity: digitPop[i].interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
                        transform: [
                          { scale: digitPop[i].interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                          { translateY: digitPop[i].interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) },
                        ],
                      }}
                    >
                      <Animated.Text style={[type.title, { color: textColor }]}>{char}</Animated.Text>
                    </Animated.View>
                  ) : isCaret ? (
                    <Animated.View style={[styles.caret, { backgroundColor: c.accent, opacity: caret }]} />
                  ) : null}
                </Animated.View>
              </Animated.View>
            );
          })}
        </Animated.View>
        <TextInput
          value={value}
          onChangeText={(t) => {
            if (status !== 'idle') return;
            onChangeText(t.replace(/\D/g, '').slice(0, CODE_LEN));
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          editable={status !== 'success'}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          maxLength={CODE_LEN}
          caretHidden
          accessibilityLabel="Six-digit code"
          style={styles.codeHidden}
        />
      </View>
      {/* Fixed space for the tick or the error, so what's below doesn't jump. */}
      <View style={styles.codeNote}>
      {status === 'success' ? (
        <Animated.View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.successTick,
            {
              opacity: tick.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
              transform: still ? [] : [{ scale: tick.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }],
            },
          ]}
        >
          <Ionicons name="checkmark-circle" size={24} color={successColor} />
        </Animated.View>
      ) : error ? (
        <Text style={[type.footnote, { color: c.danger, marginTop: 8, textAlign: 'center' }]}>{error}</Text>
      ) : null}
      </View>
    </View>
  );
}

// Square tick box with a label (consent must be ticked by the person, never pre-ticked).
export function Tick({ checked, onChange, children, label }) {
  const { c } = useTheme();
  return (
    <Press
      onPress={() => { Haptics.selectionAsync(); onChange(!checked); }}
      accessibilityRole="checkbox"
      accessibilityLabel={label ?? (typeof children === 'string' ? children : undefined)}
      accessibilityState={{ checked }}
      style={styles.tick}
    >
      <View style={[styles.tickBox, { borderColor: checked ? c.accent : c.tertiary, backgroundColor: checked ? c.accent : 'transparent' }]}>
        {checked ? <Ionicons name="checkmark" size={16} color={c.onAccent} /> : null}
      </View>
      <Text style={[type.subhead, { color: c.text, flex: 1 }]}>{children}</Text>
    </Press>
  );
}

export function FormError({ message }) {
  const { c } = useTheme();
  if (!message) return null;
  return (
    <View style={[styles.banner, { backgroundColor: c.dangerSoft }]} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={18} color={c.danger} />
      <Text style={[type.subhead, { color: c.text, flex: 1 }]}>{message}</Text>
    </View>
  );
}

export function Notice({ icon = 'information-circle-outline', children }) {
  const { c } = useTheme();
  return (
    <View style={[styles.banner, { backgroundColor: c.accentSoft }]}>
      <Ionicons name={icon} size={18} color={c.accent} />
      <Text style={[type.footnote, { color: c.text, flex: 1 }]}>{children}</Text>
    </View>
  );
}

// Static mode only: tells the tester which code to type.
export function DemoCodeHint() {
  if (!isStatic) return null;
  return <Notice icon="flask-outline">Demo mode: no email is sent. Use code {DEMO_CODE}.</Notice>;
}

/** Runs an async action with a busy flag and a friendly error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (fn) => {
    if (busy) return undefined;
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(e?.code === 'offline' ? 'You seem to be offline. Check your connection and try again.' : e?.message || 'Something went wrong. Please try again.');
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: 14 },
  codeRow: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  codeBox: { width: 46, height: 56, borderRadius: radius.sm, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  codeHidden: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.01, color: 'transparent' },
  caret: { width: 2, height: 24, borderRadius: 1 },
  codeNote: { minHeight: 32 },
  successTick: { alignItems: 'center', marginTop: 8 },
  tick: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8 },
  tickBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.sm, marginBottom: 14 },
});
