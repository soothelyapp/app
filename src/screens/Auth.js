import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import Turtle from '../components/Turtle';
import Press from '../components/Press';
import { Button, H, P, Page, TopBar } from '../components/ui';
import { CodeInput, DemoCodeHint, Field, FormError, Notice, Tick, useAction } from '../components/Form';
import { useStore } from '../store';
import { api, isStatic } from '../api';
import { getGoogleIdToken, googleAvailable } from '../google';
import { POLICY_VERSION } from '../mockApi';
import { radius, type, useTheme } from '../theme';
import { StatusScreen } from './Status';

/*
  F8–F11 sign-in screens (no reference design: built from the app's own components).
  Guests can use the whole app; an account only saves progress across phones.
  Every sign-in merges this phone's guest data into the account (server side).
*/

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const done = (navigation) =>
  navigation.reset({ index: 1, routes: [{ name: 'Tabs' }, { name: 'Account', params: { welcome: true } }] });

function Form({ children, footer }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page footer={footer}>{children}</Page>
    </KeyboardAvoidingView>
  );
}

function Divider({ label }) {
  const { c } = useTheme();
  return (
    <View style={styles.divider}>
      <View style={[styles.line, { backgroundColor: c.separator }]} />
      <Text style={[type.footnote, { color: c.tertiary }]}>{label}</Text>
      <View style={[styles.line, { backgroundColor: c.separator }]} />
    </View>
  );
}

function GoogleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <Path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </Svg>
  );
}

function GoogleButton({ onPress, busy }) {
  const { c } = useTheme();
  return (
    <Press haptic onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel="Continue with Google" style={[styles.google, { backgroundColor: c.card, borderColor: c.line, opacity: busy ? 0.5 : 1 }]}>
      <GoogleMark />
      <Text style={[type.headline, { color: c.text }]}>{busy ? 'Connecting…' : 'Continue with Google'}</Text>
    </Press>
  );
}

function PolicyLinks() {
  const { c } = useTheme();
  return (
    <>
      I agree to the <Text style={{ color: c.accent, fontWeight: '600' }}>Privacy Policy</Text> and <Text style={{ color: c.accent, fontWeight: '600' }}>Terms</Text>, and understand Soothely is a wellness app, not medical care.
    </>
  );
}

/* ---------- Landing: why sign in + the three ways ---------- */
export function SignIn({ navigation }) {
  const { c } = useTheme();
  const s = useStore();
  const google = useAction();
  const [needsPolicy, setNeedsPolicy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const googleTokenRef = useRef(null);
  const showGoogle = isStatic || googleAvailable();

  useEffect(() => () => {
    googleTokenRef.current = null;
  }, []);

  // Signing in needs the internet: show the planned offline page instead of failing later.
  if (s.online === false) {
    return <StatusScreen kind="offline" onPrimary={s.checkStatus} onSecondary={() => navigation.goBack()} />;
  }

  const acquireToken = () => (isStatic ? Promise.resolve('static-google-token') : getGoogleIdToken());

  const submitGoogle = async (idToken) => {
    await s.logInWithGoogle({ idToken, ...(needsPolicy ? { acceptedPolicy: POLICY_VERSION } : {}) });
    googleTokenRef.current = null;
    done(navigation);
  };

  const withGoogle = () =>
    google.run(async () => {
      let token = googleTokenRef.current;
      if (!token) {
        token = await acquireToken();
        if (!token) return;
        googleTokenRef.current = token;
      }
      try {
        await submitGoogle(token);
      } catch (e) {
        // New Google account: the privacy consent must be its own tick (DPDP), then try again.
        if (e?.code === 'consent_required') {
          setNeedsPolicy(true);
          return;
        }
        // Cached token expired while waiting for consent: ask for a fresh one once.
        if (e?.code === 'invalid_google') {
          googleTokenRef.current = null;
          const fresh = await acquireToken();
          if (!fresh) return;
          googleTokenRef.current = fresh;
          try {
            await submitGoogle(fresh);
            return;
          } catch (retryErr) {
            if (retryErr?.code === 'consent_required') {
              setNeedsPolicy(true);
              return;
            }
            throw retryErr;
          }
        }
        throw e;
      }
    });

  return (
    <Page>
      <TopBar title="" />
      <View style={{ alignItems: 'center' }}>
        <Turtle size={120} />
      </View>
      <H size="largeTitle" style={{ marginTop: 14 }}>Keep your progress safe</H>
      <P style={{ marginTop: 8, marginBottom: 22 }}>An account saves your favourites, check-ins and journey, so they follow you to a new phone. Everything still works without one.</P>

      <View style={[styles.benefits, { backgroundColor: c.card, borderColor: c.line }]}>
        {[
          ['cloud-done-outline', 'Back up your journey and favourites'],
          ['phone-portrait-outline', 'Pick up where you left off on any phone'],
          ['shield-checkmark-outline', 'Download or delete your data anytime'],
        ].map(([icon, t]) => (
          <View key={t} style={styles.benefit}>
            <Ionicons name={icon} size={20} color={c.accent} />
            <Text style={[type.subhead, { color: c.text, flex: 1 }]}>{t}</Text>
          </View>
        ))}
      </View>

      {showGoogle ? (
        <>
          <FormError message={google.error} />
          {needsPolicy ? (
            <View style={[styles.consentCard, { backgroundColor: c.card, borderColor: c.accent }]}>
              <Text style={[type.headline, { color: c.text, marginBottom: 4 }]}>One more step to create your account</Text>
              <Tick checked={agreed} onChange={setAgreed} label="I agree to the Privacy Policy and Terms"><PolicyLinks /></Tick>
            </View>
          ) : null}
          <GoogleButton busy={google.busy} onPress={needsPolicy && !agreed ? () => google.setError('Please tick the box to agree first.') : withGoogle} />
          <Divider label="or use your email" />
        </>
      ) : null}
      <Button title="Create an account" icon="person-add-outline" onPress={() => navigation.navigate('SignUp')} />
      <Button variant="outline" title="Log in" onPress={() => navigation.navigate('LogIn')} style={{ marginTop: 10 }} />
    </Page>
  );
}

/* ---------- Create an account (email + password) ---------- */
export function SignUp({ navigation }) {
  const { c } = useTheme();
  const s = useStore();
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [emails, setEmails] = useState(false);
  const [touched, setTouched] = useState(false);

  const emailError = touched && !EMAIL.test(email.trim()) ? 'Enter a valid email address.' : null;
  const passError = touched && password.length < 8 ? 'Use at least 8 characters.' : null;
  const policyError = touched && !agreed ? 'Please agree to continue.' : null;

  const submit = () => {
    setTouched(true);
    if (!EMAIL.test(email.trim()) || password.length < 8 || !agreed) return;
    run(async () => {
      await s.signUp({ email: email.trim(), password, acceptedPolicy: POLICY_VERSION });
      // Promotional email is a separate, optional choice (F46): recorded only if ticked.
      if (emails) await api.setConsent('marketing_email', true, POLICY_VERSION).catch(() => {});
      navigation.replace('VerifyEmail', { email: email.trim().toLowerCase() });
    });
  };

  return (
    <Form footer={<Button title={busy ? 'Creating account…' : 'Create account'} disabled={busy} onPress={submit} />}>
      <TopBar title="Create an account" />
      <P style={{ marginBottom: 20, marginTop: 4 }}>Your answers and favourites from this phone come with you.</P>
      <FormError message={error} />
      <Field label="Email" icon="mail-outline" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" textContentType="emailAddress" autoComplete="email" error={emailError} />
      <Field label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secure textContentType="newPassword" autoComplete="new-password" error={passError} hint="At least 8 characters. A short sentence works well." />
      <View style={{ marginTop: 4 }}>
        <Tick checked={agreed} onChange={setAgreed} label="I agree to the Privacy Policy and Terms"><PolicyLinks /></Tick>
        {policyError ? <Text style={[type.footnote, { color: c.danger, marginLeft: 34 }]}>{policyError}</Text> : null}
        <Tick checked={emails} onChange={setEmails}>Send me occasional tips, new practices and offers by email (optional).</Tick>
      </View>
    </Form>
  );
}

/* ---------- Verify email ---------- */
export function VerifyEmail({ navigation, route }) {
  const { c } = useTheme();
  const s = useStore();
  const email = route.params?.email ?? s.account?.email;
  const { busy, error, setError, run } = useAction();
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);

  const submit = (value = code) =>
    run(async () => {
      await s.verifyEmail(value);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      done(navigation);
    });

  return (
    <Form footer={<><Button title={busy ? 'Checking…' : 'Verify email'} disabled={busy || code.length !== 6} onPress={() => submit()} /><Button variant="text" title="I’ll do this later" onPress={() => done(navigation)} style={{ marginTop: 6 }} /></>}>
      <TopBar title="Verify your email" />
      <View style={{ alignItems: 'center', marginTop: 10 }}>
        <View style={[styles.bigIcon, { backgroundColor: c.accentSoft }]}>
          <Ionicons name="mail-open-outline" size={46} color={c.accent} />
        </View>
      </View>
      <H style={{ marginTop: 16 }}>Check your inbox</H>
      <P style={{ marginTop: 6, marginBottom: 22 }}>We sent a 6-digit code to {email || 'your email'}. It expires in 10 minutes.</P>
      <DemoCodeHint />
      <CodeInput value={code} onChangeText={(v) => { setCode(v); setError(null); if (v.length === 6) submit(v); }} error={error} />
      <Button
        variant="text"
        title={sent ? 'New code sent' : 'Send a new code'}
        onPress={() => run(async () => { await api.resendVerification(); setSent(true); })}
        style={{ marginTop: 8 }}
      />
    </Form>
  );
}

/* ---------- Log in (password) ---------- */
export function LogIn({ navigation }) {
  const s = useStore();
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = () =>
    run(async () => {
      if (!EMAIL.test(email.trim()) || !password) throw new Error('Enter your email and password.');
      await s.logIn({ email: email.trim(), password });
      done(navigation);
    });

  return (
    <Form footer={<Button title={busy ? 'Logging in…' : 'Log in'} disabled={busy} onPress={submit} />}>
      <TopBar title="Log in" />
      <P style={{ marginBottom: 20, marginTop: 4 }}>Welcome back. What you did on this phone as a guest is kept.</P>
      <FormError message={error} />
      <Field label="Email" icon="mail-outline" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" textContentType="emailAddress" autoComplete="email" />
      <Field label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} placeholder="Your password" secure textContentType="password" autoComplete="current-password" onSubmitEditing={submit} />
      <View style={styles.links}>
        <Button variant="text" title="Forgot password?" onPress={() => navigation.navigate('ForgotPassword', { email })} />
        <Button variant="text" title="Email me a code instead" onPress={() => navigation.navigate('CodeLogin', { email })} />
      </View>
    </Form>
  );
}

/* ---------- Log in with an email code (OTP) ---------- */
export function CodeLogin({ navigation, route }) {
  const s = useStore();
  const { busy, error, setError, run } = useAction();
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [step, setStep] = useState('email');
  const [code, setCode] = useState('');

  const request = () =>
    run(async () => {
      if (!EMAIL.test(email.trim())) throw new Error('Enter a valid email address.');
      await api.requestLoginCode(email.trim());
      setStep('code');
    });
  const verify = (value = code) =>
    run(async () => {
      await s.logInWithCode({ email: email.trim(), code: value });
      done(navigation);
    });

  if (step === 'email') {
    return (
      <Form footer={<Button title={busy ? 'Sending…' : 'Send me a code'} disabled={busy} onPress={request} />}>
        <TopBar title="Log in with a code" />
        <P style={{ marginBottom: 20, marginTop: 4 }}>No password needed. We’ll email you a 6-digit code.</P>
        <FormError message={error} />
        <Field label="Email" icon="mail-outline" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" textContentType="emailAddress" autoComplete="email" onSubmitEditing={request} />
      </Form>
    );
  }
  return (
    <Form footer={<Button title={busy ? 'Checking…' : 'Log in'} disabled={busy || code.length !== 6} onPress={() => verify()} />}>
      <TopBar title="Enter your code" onBack={() => { setStep('email'); setCode(''); setError(null); }} />
      {/* Same message whether or not the email has an account, so nobody can probe for accounts. */}
      <P style={{ marginBottom: 22, marginTop: 4 }}>If {email.trim()} has a Soothely account, a code is on its way. It expires in 10 minutes.</P>
      <DemoCodeHint />
      <CodeInput value={code} onChangeText={(v) => { setCode(v); setError(null); if (v.length === 6) verify(v); }} error={error} />
      <Button variant="text" title="Send a new code" onPress={() => run(() => api.requestLoginCode(email.trim()))} style={{ marginTop: 8 }} />
    </Form>
  );
}

/* ---------- Forgot password: code + new password ---------- */
export function ForgotPassword({ navigation, route }) {
  const s = useStore();
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [step, setStep] = useState('email');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');

  const request = () =>
    run(async () => {
      if (!EMAIL.test(email.trim())) throw new Error('Enter a valid email address.');
      await api.requestLoginCode(email.trim());
      setStep('reset');
    });
  const reset = () =>
    run(async () => {
      if (code.length !== 6) throw new Error('Enter the 6-digit code from the email.');
      if (password.length < 8) throw new Error('Use at least 8 characters for the new password.');
      await s.resetPassword({ email: email.trim(), code, newPassword: password });
      done(navigation);
    });

  if (step === 'email') {
    return (
      <Form footer={<Button title={busy ? 'Sending…' : 'Send me a code'} disabled={busy} onPress={request} />}>
        <TopBar title="Reset your password" />
        <P style={{ marginBottom: 20, marginTop: 4 }}>Enter your account email. We’ll send a code so you can choose a new password.</P>
        <FormError message={error} />
        <Field label="Email" icon="mail-outline" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" textContentType="emailAddress" autoComplete="email" onSubmitEditing={request} />
      </Form>
    );
  }
  return (
    <Form footer={<Button title={busy ? 'Saving…' : 'Save new password'} disabled={busy} onPress={reset} />}>
      <TopBar title="Choose a new password" onBack={() => setStep('email')} />
      <P style={{ marginBottom: 22, marginTop: 4 }}>If {email.trim()} has an account, we sent it a code. Other phones will be signed out.</P>
      <DemoCodeHint />
      <FormError message={error} />
      <CodeInput value={code} onChangeText={setCode} autoFocus />
      <View style={{ height: 14 }} />
      <Field label="New password" icon="lock-closed-outline" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secure textContentType="newPassword" autoComplete="new-password" />
    </Form>
  );
}

/* ---------- Change (or set) password, signed in ---------- */
export function ChangePassword({ navigation }) {
  const s = useStore();
  const { busy, error, run } = useAction();
  const hasPassword = s.account?.hasPassword;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saved, setSaved] = useState(false);

  const submit = () =>
    run(async () => {
      if (next.length < 8) throw new Error('Use at least 8 characters for the new password.');
      if (next !== confirm) throw new Error('The two new passwords don’t match.');
      await s.changePassword({ ...(hasPassword ? { currentPassword: current } : {}), newPassword: next });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSaved(true);
    });

  if (saved) {
    return (
      <Page footer={<Button title="Done" onPress={() => navigation.goBack()} />}>
        <TopBar title="" />
        <View style={{ flex: 1, alignItems: 'center', marginTop: 40 }}>
          <Turtle size={130} />
          <H style={{ marginTop: 16 }}>Password saved</H>
          <P style={{ marginTop: 6 }}>Other phones signed in to your account have been signed out. We’ve emailed you a note about the change.</P>
        </View>
      </Page>
    );
  }
  return (
    <Form footer={<Button title={busy ? 'Saving…' : 'Save password'} disabled={busy} onPress={submit} />}>
      <TopBar title={hasPassword ? 'Change password' : 'Set a password'} />
      {!hasPassword ? <Notice>You sign in with Google or email codes. A password adds another way in.</Notice> : null}
      <FormError message={error} />
      {hasPassword ? <Field label="Current password" icon="lock-closed-outline" value={current} onChangeText={setCurrent} secure textContentType="password" autoComplete="current-password" /> : null}
      <Field label="New password" icon="key-outline" value={next} onChangeText={setNext} secure placeholder="At least 8 characters" textContentType="newPassword" autoComplete="new-password" />
      <Field label="Confirm new password" icon="key-outline" value={confirm} onChangeText={setConfirm} secure textContentType="newPassword" onSubmitEditing={submit} />
    </Form>
  );
}

const styles = StyleSheet.create({
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 16 },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  google: { height: 50, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  benefits: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 12, marginBottom: 20 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  consentCard: { borderRadius: radius.md, borderWidth: 1.5, padding: 12, marginBottom: 12 },
  bigIcon: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  links: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
});
