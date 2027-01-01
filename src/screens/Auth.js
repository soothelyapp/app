import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Turtle from '../components/Turtle';
import Press from '../components/Press';
import { Button, H, P, Page, TopBar } from '../components/ui';
import { CodeInput, DemoCodeHint, Field, FormError, Notice, Tick, useAction } from '../components/Form';
import EmailVerified from '../components/EmailVerified';
import { useReducedMotion } from '../components/motion';
import { B, GoogleMark } from '../components/v11';
import { useGoogleSignIn } from '../useGoogleSignIn';
import { useStore } from '../store';
import { api } from '../api';
import { POLICY_VERSION } from '../mockApi';
import { SCENES, radius, type, useTheme } from '../theme';
import { StatusScreen } from './Status';

/*
  F8–F11 sign-in screens (no reference design: built from the app's own components).
  Guests can use the whole app; an account only saves progress across phones.
  Every sign-in merges this phone's guest data into the account (server side).
*/

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const done = (navigation) =>
  navigation.reset({ index: 1, routes: [{ name: 'Tabs' }, { name: 'Account', params: { welcome: true } }] });

// Coordinates checking/success/error-clear timing for six-digit code screens.
function useCodeFlow(setCode) {
  const still = useReducedMotion();
  const stillRef = useRef(still);
  const alive = useRef(true);
  const statusRef = useRef('idle');
  const clearTimer = useRef(null);
  const waitTimers = useRef([]);
  const verifiedResolvers = useRef([]);
  const [status, setStatus] = useState('idle');
  const [verified, setVerified] = useState(null);

  useEffect(() => {
    stillRef.current = still;
  }, [still]);

  useEffect(() => () => {
    alive.current = false;
    clearTimeout(clearTimer.current);
    // Resolve pending waits on unmount so store session updates still run.
    waitTimers.current.forEach(({ id, resolve }) => {
      clearTimeout(id);
      resolve();
    });
    waitTimers.current = [];
    verifiedResolvers.current.forEach((resolve) => resolve());
    verifiedResolvers.current = [];
  }, []);

  const set = (next) => {
    statusRef.current = next;
    if (alive.current) setStatus(next);
  };

  const celebrate = (kind) => {
    set('success');
    return new Promise((resolve) => {
      const entry = { id: null, resolve };
      entry.id = setTimeout(() => {
        waitTimers.current = waitTimers.current.filter((x) => x !== entry);
        if (!alive.current || !kind) {
          resolve();
          return;
        }
        verifiedResolvers.current.push(resolve);
        setVerified(kind);
      }, stillRef.current ? 250 : 700);
      waitTimers.current.push(entry);
    });
  };

  const doneVerified = () => {
    const pending = verifiedResolvers.current;
    verifiedResolvers.current = [];
    pending.forEach((resolve) => resolve());
  };

  const scheduleClear = () => {
    clearTimeout(clearTimer.current);
    clearTimer.current = setTimeout(() => {
      if (alive.current) setCode('');
    }, stillRef.current ? 0 : 380);
  };

  const cancelClear = () => clearTimeout(clearTimer.current);
  const isLocked = () => statusRef.current !== 'idle';

  return { status, set, celebrate, scheduleClear, cancelClear, isLocked, verified, doneVerified };
}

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
  const google = useGoogleSignIn(() => done(navigation));

  // Signing in needs the internet: show the planned offline page instead of failing later.
  if (s.online === false) {
    return <StatusScreen kind="offline" onPrimary={s.checkStatus} onSecondary={() => navigation.goBack()} />;
  }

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

      {google.available ? (
        <>
          <FormError message={google.error} />
          {google.needsPolicy ? (
            <View style={[styles.consentCard, { backgroundColor: c.card, borderColor: c.accent }]}>
              <Text style={[type.headline, { color: c.text, marginBottom: 4 }]}>One more step to create your account</Text>
              <Tick checked={google.agreed} onChange={google.setAgreed} label="I agree to the Privacy Policy and Terms"><PolicyLinks /></Tick>
            </View>
          ) : null}
          <GoogleButton busy={google.busy} onPress={google.signIn} />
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
  const S = SCENES[c.scene] || SCENES.mist;
  const s = useStore();
  const email = route.params?.email ?? s.account?.email;
  const { busy, error, setError, run } = useAction();
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const flow = useCodeFlow(setCode);
  const locked = busy || flow.status !== 'idle';

  const submit = (value = code) => {
    if (value.length !== 6 || flow.isLocked() || busy) return;
    flow.cancelClear();
    flow.set('checking');
    run(async () => {
      try {
        await s.verifyEmail(value, async () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          await flow.celebrate('verify');
        });
        done(navigation);
      } catch (e) {
        flow.set('idle');
        flow.scheduleClear();
        throw e;
      }
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <View
        style={{ flex: 1 }}
        aria-hidden={!!flow.verified}
        importantForAccessibility={flow.verified ? 'no-hide-descendants' : 'auto'}
      >
        <Form
          footer={(
            <>
              <Button title={busy ? 'Checking…' : 'Verify email'} disabled={locked || code.length !== 6} onPress={() => submit()} />
              <Button
                variant="text"
                title="I’ll do this later"
                onPress={() => {
                  if (!locked) done(navigation);
                }}
                style={{ marginTop: 6, opacity: locked ? 0.4 : 1 }}
              />
            </>
          )}
        >
          <TopBar title="Verify your email" back={flow.status !== 'success'} onBack={flow.status === 'checking' ? () => {} : undefined} />
          <View style={{ alignItems: 'center', marginTop: 10 }}>
            <View style={[styles.bigIcon, { backgroundColor: c.accentSoft }]}>
              <Ionicons name="mail-open-outline" size={46} color={c.accent} />
            </View>
          </View>
          <H style={{ marginTop: 16 }}>{route.params?.later && !sent ? 'Verify your email' : 'Check your inbox'}</H>
          {/* Opened later from Settings, the sign-up code has usually expired: say so, don't claim a new one was sent. */}
          <P style={{ marginTop: 6, marginBottom: 22 }}>
            {route.params?.later && !sent
              ? `Tap “Send a new code” and we’ll email 6 digits to ${email || 'you'}.`
              : `We sent a 6-digit code to ${email || 'your email'}. It expires in 10 minutes.`}
          </P>
          <DemoCodeHint />
          <CodeInput
            value={code}
            status={flow.status}
            onChangeText={(v) => {
              if (flow.isLocked()) return;
              flow.cancelClear();
              setCode(v);
              setError(null);
              if (v.length === 6) submit(v);
            }}
            error={error}
          />
          <Button
            variant="text"
            title={sent ? 'New code sent' : 'Send a new code'}
            onPress={() => {
              if (!locked) run(async () => { await api.resendVerification(); setSent(true); });
            }}
            style={{ marginTop: 8, opacity: locked ? 0.4 : 1 }}
          />
        </Form>
      </View>
      {flow.verified ? (
        <EmailVerified
          scene={S}
          title={<>email <B>verified.</B></>}
          text="You’re good to go."
          onDone={flow.doneVerified}
        />
      ) : null}
    </View>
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
  const { c } = useTheme();
  const S = SCENES[c.scene] || SCENES.mist;
  const s = useStore();
  const { busy, error, setError, run } = useAction();
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [step, setStep] = useState('email');
  const [code, setCode] = useState('');
  const flow = useCodeFlow(setCode);
  const locked = busy || flow.status !== 'idle';

  const request = () =>
    run(async () => {
      if (!EMAIL.test(email.trim())) throw new Error('Enter a valid email address.');
      await api.requestLoginCode(email.trim());
      flow.cancelClear();
      flow.set('idle');
      setCode('');
      setStep('code');
    });
  const verify = (value = code) => {
    if (value.length !== 6 || flow.isLocked() || busy) return;
    flow.cancelClear();
    flow.set('checking');
    run(async () => {
      try {
        await s.logInWithCode({ email: email.trim(), code: value }, () => flow.celebrate('login'));
        done(navigation);
      } catch (e) {
        flow.set('idle');
        flow.scheduleClear();
        throw e;
      }
    });
  };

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
    <View style={{ flex: 1 }}>
      <View
        style={{ flex: 1 }}
        aria-hidden={!!flow.verified}
        importantForAccessibility={flow.verified ? 'no-hide-descendants' : 'auto'}
      >
        <Form footer={<Button title={busy ? 'Checking…' : 'Log in'} disabled={locked || code.length !== 6} onPress={() => verify()} />}>
          <TopBar
            title="Enter your code"
            back={flow.status !== 'success'}
            onBack={() => {
              if (locked) return;
              flow.cancelClear();
              flow.set('idle');
              setStep('email');
              setCode('');
              setError(null);
            }}
          />
          {/* Same message whether or not the email has an account, so nobody can probe for accounts. */}
          <P style={{ marginBottom: 22, marginTop: 4 }}>If {email.trim()} has a Soothely account, a code is on its way. It expires in 10 minutes.</P>
          <DemoCodeHint />
          <CodeInput
            value={code}
            status={flow.status}
            onChangeText={(v) => {
              if (flow.isLocked()) return;
              flow.cancelClear();
              setCode(v);
              setError(null);
              if (v.length === 6) verify(v);
            }}
            error={error}
          />
          <Button
            variant="text"
            title="Send a new code"
            onPress={() => {
              if (!locked) run(() => api.requestLoginCode(email.trim()));
            }}
            style={{ marginTop: 8, opacity: locked ? 0.4 : 1 }}
          />
        </Form>
      </View>
      {flow.verified ? (
        <EmailVerified
          scene={S}
          title={<>welcome <B>back.</B></>}
          text="You’re logged in."
          onDone={flow.doneVerified}
        />
      ) : null}
    </View>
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
