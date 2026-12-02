import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Press from './Press';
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

// Six-digit code: one input, drawn as six boxes.
export function CodeInput({ value, onChangeText, error, autoFocus = true }) {
  const { c } = useTheme();
  const digits = value.padEnd(6, ' ').slice(0, 6).split('');
  return (
    <View style={{ marginBottom: 6 }}>
      <View>
        <View style={styles.codeRow} pointerEvents="none">
          {digits.map((d, i) => {
            const active = i === Math.min(value.length, 5);
            return (
              <View key={i} style={[styles.codeBox, { backgroundColor: c.card, borderColor: error ? c.danger : active ? c.accent : c.separator }]}>
                <Text style={[type.title, { color: c.text }]}>{d.trim()}</Text>
              </View>
            );
          })}
        </View>
        <TextInput
          value={value}
          onChangeText={(t) => onChangeText(t.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          maxLength={6}
          caretHidden
          accessibilityLabel="Six-digit code"
          style={styles.codeHidden}
        />
      </View>
      {error ? <Text style={[type.footnote, { color: c.danger, marginTop: 8, textAlign: 'center' }]}>{error}</Text> : null}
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
  tick: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8 },
  tickBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.sm, marginBottom: 14 },
});
