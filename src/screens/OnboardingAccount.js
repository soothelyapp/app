import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Press from '../components/Press';
import { CodeInput, DemoCodeHint, useAction } from '../components/Form';
import { B, Body, GoogleMark, Header, PAD, Pill, Poster, RoundButton, Small, TextButton } from '../components/v11';
import { useGoogleSignIn } from '../useGoogleSignIn';
import { useStore } from '../store';
import { api } from '../api';
import { POLICY_VERSION } from '../mockApi';
import { COLORS, FONT, useScenes } from '../theme';

// Account step inside Onboarding (outside NavigationContainer: no navigation/route).
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OFFLINE_MSG = 'You seem to be offline. Check your connection and try again.';

const STEP_LABELS = {
  choose: 'Step 1 of 3',
  signup: 'Step 2 of 3',
  verify: 'Step 3 of 3',
  login: 'Step 2 of 3',
  logincode: 'Step 3 of 3',
};

function ObError({ scene, message }) {
  if (!message) return null;
  const tint = scene.dark ? '#E8776F' : COLORS.beacon;
  const bg = scene.dark ? 'rgba(232,119,111,0.18)' : 'rgba(200,66,58,0.12)';
  return (
    <View style={[styles.banner, { backgroundColor: bg, borderColor: tint }]} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={18} color={tint} />
      <Text style={[styles.bannerText, { color: scene.fg }]}>{message}</Text>
    </View>
  );
}

function ObField({ scene, label, icon, value, onChangeText, secure, error, hint, ...rest }) {
  const [hidden, setHidden] = useState(true);
  const [focus, setFocus] = useState(false);
  const errColor = scene.dark ? '#E8776F' : COLORS.beacon;
  const bg = scene.dark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.88)';
  const idleBorder = scene.dark ? 'rgba(247,241,229,0.22)' : 'rgba(22,30,51,0.18)';
  const border = error ? errColor : focus ? scene.fg : idleBorder;
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={[styles.label, { color: scene.fg2 }]}>{label}</Text> : null}
      <View style={[styles.field, { backgroundColor: bg, borderColor: border }]}>
        {icon ? <Ionicons name={icon} size={19} color={scene.fg2} /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secure && hidden}
          placeholderTextColor={scene.fg2}
          selectionColor={scene.dark ? COLORS.apricot : COLORS.ember}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={label}
          style={[styles.input, { color: scene.fg }]}
          {...rest}
        />
        {secure ? (
          <Press
            onPress={() => setHidden(!hidden)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            style={styles.eye}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={scene.fg2} />
          </Press>
        ) : null}
      </View>
      {error ? <Text style={[styles.hint, { color: errColor }]}>{error}</Text> : null}
      {!error && hint ? <Text style={[styles.hint, { color: scene.fg2 }]}>{hint}</Text> : null}
    </View>
  );
}

function ObTick({ scene, checked, onChange, children, label }) {
  const accent = scene.dark ? COLORS.apricot : COLORS.night;
  const checkFg = scene.dark ? COLORS.night : COLORS.moon;
  const boxBorder = checked ? accent : scene.fg2;
  return (
    <Press
      onPress={() => { Haptics.selectionAsync(); onChange(!checked); }}
      accessibilityRole="checkbox"
      accessibilityLabel={label ?? (typeof children === 'string' ? children : undefined)}
      accessibilityState={{ checked }}
      style={styles.tick}
    >
      <View style={[styles.tickBox, { borderColor: boxBorder, backgroundColor: checked ? accent : 'transparent' }]}>
        {checked ? <Ionicons name="checkmark" size={15} color={checkFg} /> : null}
      </View>
      <Text style={[styles.tickText, { color: scene.fg }]}>{children}</Text>
    </Press>
  );
}

function PolicyText({ scene }) {
  const linkColor = scene.dark ? COLORS.apricot : COLORS.night;
  return (
    <>
      I agree to the <Text style={{ color: linkColor, fontFamily: FONT.sansSemi }}>Privacy Policy</Text> and <Text style={{ color: linkColor, fontFamily: FONT.sansSemi }}>Terms</Text>, and understand Soothely is a wellness app, not medical care.
    </>
  );
}

export default function OnboardingAccount({ onBack, onGuest, onSignedIn }) {
  const S = useScenes().mist;
  const insets = useSafeAreaInsets();
  const s = useStore();
  const google = useGoogleSignIn((data) => onSignedIn(data));
  const action = useAction();
  const submitting = useRef(false);
  const pendingAuth = useRef(null);

  const [view, setView] = useState('choose');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [emails, setEmails] = useState(false);
  const [touched, setTouched] = useState(false);
  const [errorCode, setErrorCode] = useState(null);
  const [code, setCode] = useState('');
  const [resent, setResent] = useState(false);
  const [usePassword, setUsePassword] = useState(false);

  const offlineMsg = s.online === false ? OFFLINE_MSG : null;
  const errColor = S.dark ? '#E8776F' : COLORS.beacon;
  const accent = S.dark ? COLORS.apricot : COLORS.night;
  const cardBg = S.dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.88)';
  const busy = action.busy || google.busy;

  const runOnce = (fn) => {
    if (submitting.current || busy) return undefined;
    submitting.current = true;
    return action.run(fn).finally(() => {
      submitting.current = false;
    });
  };

  const goView = (next) => {
    if (busy) return;
    action.setError(null);
    google.setError(null);
    setErrorCode(null);
    setResent(false);
    setTouched(false);
    if (next === 'login') setPassword('');
    if (next === 'logincode' || next === 'verify') setCode('');
    setView(next);
  };

  const emailError = touched && !EMAIL.test(email.trim()) ? 'Enter a valid email address.' : null;
  const passError = touched && password.length < 8 ? 'Use at least 8 characters.' : null;
  const policyError = touched && !agreed ? 'Please agree to continue.' : null;

  const submitSignup = () => {
    if (submitting.current || busy) return;
    setTouched(true);
    if (!EMAIL.test(email.trim()) || password.length < 8 || !agreed) return;
    setErrorCode(null);
    runOnce(async () => {
      try {
        const data = await s.signUp({ email: email.trim(), password, acceptedPolicy: POLICY_VERSION });
        if (emails) await api.setConsent('marketing_email', true, POLICY_VERSION).catch(() => {});
        pendingAuth.current = data;
        setEmail(email.trim().toLowerCase());
        setCode('');
        setResent(false);
        setView('verify');
      } catch (e) {
        setErrorCode(e?.code ?? null);
        throw e;
      }
    });
  };

  const submitVerify = (value = code) => {
    if (value.length !== 6) return;
    runOnce(async () => {
      await s.verifyEmail(value);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSignedIn(pendingAuth.current);
    });
  };

  const resendVerify = () =>
    runOnce(async () => {
      await api.resendVerification();
      setResent(true);
    });

  const requestCode = () =>
    runOnce(async () => {
      if (!EMAIL.test(email.trim())) throw new Error('Enter a valid email address.');
      await api.requestLoginCode(email.trim());
      setCode('');
      setResent(false);
      setView('logincode');
    });

  const submitPassword = () =>
    runOnce(async () => {
      if (!EMAIL.test(email.trim()) || !password) throw new Error('Enter your email and password.');
      const data = await s.logIn({ email: email.trim(), password });
      onSignedIn(data);
    });

  const submitLoginCode = (value = code) => {
    if (value.length !== 6) return;
    runOnce(async () => {
      const data = await s.logInWithCode({ email: email.trim(), code: value });
      onSignedIn(data);
    });
  };

  const resendLoginCode = () =>
    runOnce(async () => {
      await api.requestLoginCode(email.trim());
      setResent(true);
    });

  const backButton =
    view === 'verify' ? (
      <View style={{ width: 40, height: 40 }} />
    ) : (
      <RoundButton
        scene={S}
        icon="back"
        label="Back"
        onPress={() => {
          if (view === 'choose') onBack();
          else if (view === 'logincode') goView('login');
          else goView('choose');
        }}
      />
    );

  let body;
  let foot;

  if (view === 'choose') {
    body = (
      <>
        <Poster color={S.fg} style={{ marginTop: 28 }}>keep this space <B>yours.</B></Poster>
        <Body color={S.fg2} style={{ marginTop: 12, maxWidth: 360 }}>Sign in so your progress follows you to any phone.</Body>
        <View style={{ marginTop: 22 }}>
          <ObError scene={S} message={google.error || offlineMsg} />
          {google.available && google.needsPolicy ? (
            <View style={[styles.consentCard, { backgroundColor: cardBg, borderColor: accent }]}>
              <Text style={[styles.consentTitle, { color: S.fg }]}>One more step to create your account</Text>
              <ObTick scene={S} checked={google.agreed} onChange={google.setAgreed} label="I agree to the Privacy Policy and Terms">
                <PolicyText scene={S} />
              </ObTick>
            </View>
          ) : null}
        </View>
      </>
    );
    foot = (
      <View style={{ gap: 10 }}>
        {google.available ? (
          <>
            <Pill
              scene={S}
              title={google.busy ? 'Connecting…' : 'Continue with Google'}
              icon={<GoogleMark />}
              disabled={busy}
              onPress={() => { if (!busy) google.signIn(); }}
            />
            <Pill scene={S} outline title="Sign up with email" disabled={busy} onPress={() => goView('signup')} />
          </>
        ) : (
          <Pill scene={S} title="Sign up with email" disabled={busy} onPress={() => goView('signup')} />
        )}
        <Pill scene={S} outline title="I already have an account" disabled={busy} onPress={() => goView('login')} />
        <TextButton title="Continue as guest" color={S.fg} underline onPress={() => { if (!busy) onGuest(); }} style={{ alignSelf: 'center' }} />
      </View>
    );
  } else if (view === 'signup') {
    body = (
      <>
        <Poster size="d2" color={S.fg} style={{ marginTop: 18 }}>create your <B>account.</B></Poster>
        <Small color={S.fg2} style={{ marginTop: 8, marginBottom: 20, fontSize: 13.5, lineHeight: 19 }}>Your answers and favourites from this phone come with you.</Small>
        <ObError scene={S} message={action.error || offlineMsg} />
        {errorCode === 'email_taken' ? (
          <TextButton
            title="Log in instead"
            color={accent}
            underline
            onPress={() => goView('login')}
            style={{ alignSelf: 'flex-start', marginTop: -6, marginBottom: 10 }}
          />
        ) : null}
        <ObField
          scene={S}
          label="Email"
          icon="mail-outline"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          error={emailError}
        />
        <ObField
          scene={S}
          label="Password"
          icon="lock-closed-outline"
          value={password}
          onChangeText={setPassword}
          placeholder="At least 8 characters"
          secure
          textContentType="newPassword"
          autoComplete="new-password"
          error={passError}
          hint="At least 8 characters. A short sentence works well."
        />
        <View style={{ marginTop: 4 }}>
          <ObTick scene={S} checked={agreed} onChange={setAgreed} label="I agree to the Privacy Policy and Terms">
            <PolicyText scene={S} />
          </ObTick>
          {policyError ? <Text style={[styles.hint, { color: errColor, marginLeft: 34, marginTop: -2, marginBottom: 4 }]}>{policyError}</Text> : null}
          <ObTick scene={S} checked={emails} onChange={setEmails}>
            Send me occasional tips, new practices and offers by email (optional).
          </ObTick>
        </View>
      </>
    );
    foot = (
      <View style={{ gap: 4 }}>
        <Pill scene={S} title={action.busy ? 'Creating account…' : 'Create account'} disabled={busy} onPress={submitSignup} />
        <TextButton title="Continue as guest" color={S.fg} onPress={() => { if (!busy) onGuest(); }} style={{ alignSelf: 'center' }} />
      </View>
    );
  } else if (view === 'verify') {
    const shownEmail = email.trim().toLowerCase() || s.account?.email || 'your email';
    body = (
      <>
        <Poster size="d2" color={S.fg} style={{ marginTop: 18 }}>check your <B>inbox.</B></Poster>
        <Small color={S.fg2} style={{ marginTop: 8, marginBottom: 20, fontSize: 13.5, lineHeight: 19 }}>
          {`We sent a 6-digit code to ${shownEmail}. It expires in 10 minutes.`}
        </Small>
        <DemoCodeHint />
        <CodeInput
          value={code}
          onChangeText={(v) => {
            setCode(v);
            action.setError(null);
            if (v.length === 6) submitVerify(v);
          }}
          error={action.error || offlineMsg}
        />
        <TextButton
          title={resent ? 'New code sent' : 'Send a new code'}
          color={accent}
          onPress={resendVerify}
          style={{ alignSelf: 'center', marginTop: 8 }}
        />
      </>
    );
    foot = (
      <View style={{ gap: 4 }}>
        <Pill scene={S} title={action.busy ? 'Checking…' : 'Verify email'} disabled={busy || code.length !== 6} onPress={() => submitVerify()} />
        <TextButton title="I’ll do this later" color={S.fg} onPress={() => onSignedIn(pendingAuth.current)} style={{ alignSelf: 'center' }} />
      </View>
    );
  } else if (view === 'login') {
    body = (
      <>
        <Poster size="d2" color={S.fg} style={{ marginTop: 18 }}>welcome <B>back.</B></Poster>
        <Small color={S.fg2} style={{ marginTop: 8, marginBottom: 20, fontSize: 13.5, lineHeight: 19 }}>
          What you did on this phone as a guest is kept.
        </Small>
        <ObError scene={S} message={action.error || offlineMsg} />
        <ObField
          scene={S}
          label="Email"
          icon="mail-outline"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          onSubmitEditing={usePassword ? undefined : requestCode}
        />
        {usePassword ? (
          <ObField
            scene={S}
            label="Password"
            icon="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            secure
            textContentType="password"
            autoComplete="current-password"
            onSubmitEditing={submitPassword}
          />
        ) : null}
        <TextButton
          title={usePassword ? 'Email me a code instead' : 'Use my password instead'}
          color={accent}
          underline
          onPress={() => {
            action.setError(null);
            setUsePassword((v) => !v);
          }}
          style={{ alignSelf: 'flex-start' }}
        />
      </>
    );
    foot = (
      <View style={{ gap: 4 }}>
        <Pill
          scene={S}
          title={usePassword ? (action.busy ? 'Logging in…' : 'Log in') : (action.busy ? 'Sending…' : 'Email me a code')}
          disabled={busy}
          onPress={usePassword ? submitPassword : requestCode}
        />
        <TextButton title="Continue as guest" color={S.fg} onPress={() => { if (!busy) onGuest(); }} style={{ alignSelf: 'center' }} />
      </View>
    );
  } else {
    body = (
      <>
        <Poster size="d2" color={S.fg} style={{ marginTop: 18 }}>enter your <B>code.</B></Poster>
        <Small color={S.fg2} style={{ marginTop: 8, marginBottom: 20, fontSize: 13.5, lineHeight: 19 }}>
          {`If ${email.trim()} has a Soothely account, a code is on its way. It expires in 10 minutes.`}
        </Small>
        <DemoCodeHint />
        <CodeInput
          value={code}
          onChangeText={(v) => {
            setCode(v);
            action.setError(null);
            if (v.length === 6) submitLoginCode(v);
          }}
          error={action.error || offlineMsg}
        />
        <TextButton
          title={resent ? 'New code sent' : 'Send a new code'}
          color={accent}
          onPress={resendLoginCode}
          style={{ alignSelf: 'center', marginTop: 8 }}
        />
      </>
    );
    foot = (
      <View style={{ gap: 4 }}>
        <Pill scene={S} title={action.busy ? 'Checking…' : 'Log in'} disabled={busy || code.length !== 6} onPress={() => submitLoginCode()} />
        <TextButton title="Continue as guest" color={S.fg} onPress={() => { if (!busy) onGuest(); }} style={{ alignSelf: 'center' }} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flex: 1, paddingTop: insets.top + 8, paddingHorizontal: PAD, paddingBottom: insets.bottom + 24 }}>
        <Header
          scene={S}
          left={backButton}
          right={<Small color={S.fg2} style={{ fontFamily: FONT.sansMedium, fontSize: 13 }}>{STEP_LABELS[view]}</Small>}
          help={false}
        />
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
        {foot}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 14 },
  bannerText: { fontFamily: FONT.sans, fontSize: 14, lineHeight: 19, flex: 1 },
  label: { fontFamily: FONT.sansSemi, fontSize: 12.5, lineHeight: 17, marginBottom: 6, marginLeft: 2 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 14 },
  input: { flex: 1, fontFamily: FONT.sans, fontSize: 16, height: '100%' },
  eye: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  hint: { fontFamily: FONT.sans, fontSize: 12.5, lineHeight: 17, marginTop: 5, marginLeft: 2 },
  tick: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10, minHeight: 44 },
  tickBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tickText: { fontFamily: FONT.sans, fontSize: 14, lineHeight: 19, flex: 1 },
  consentCard: { borderRadius: 16, borderWidth: 1.5, padding: 12, marginBottom: 8 },
  consentTitle: { fontFamily: FONT.sansSemi, fontSize: 15, lineHeight: 20, marginBottom: 4 },
});
