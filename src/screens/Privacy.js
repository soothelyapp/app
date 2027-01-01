import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Turtle from '../components/Turtle';
import Press from '../components/Press';
import { Badge, Button, Card, Gradient, Group, H, Hills, ListRow, P, Page, TopBar } from '../components/ui';
import { FormError, Notice, useAction } from '../components/Form';
import { useStore } from '../store';
import { api, isStatic } from '../api';
import { resetStaticData } from '../mockApi';
import { sendSampleNudge } from '../nudges';
import * as Notifications from 'expo-notifications';
import { ensureNotifications, notificationsBlocked } from '../notify';
import { COLORS, FONT, radius, type, useTheme, useScenes } from '../theme';
import Sea from '../components/Sea';
import { setAnalyticsConsent } from '../analytics';
import { B, Icon, PAD, PickList, Poster, Small, TextButton, Toggle } from '../components/v11';
import { loadEvenings } from '../evening';

const when = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/* ---------- Account (signed in) ---------- */
export function Account({ navigation, route }) {
  const { c } = useTheme();
  const s = useStore();
  const out = useAction();
  const [confirmOut, setConfirmOut] = useState(false);
  const a = s.account;

  // Signed out (or deleted) while this screen is open: go back to Settings.
  useEffect(() => {
    if (!a) navigation.goBack();
  }, [a, navigation]);
  if (!a) return null;

  const methods = [a.hasPassword && 'Password', a.google && 'Google', 'Email code'].filter(Boolean).join(' · ');
  return (
    <Page>
      <TopBar title="Account" />
      {route.params?.welcome ? (
        <Card tint="mint" style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 16 }}>
          <Ionicons name="checkmark-circle" size={24} color={c.tints.mint.fg} />
          <Text style={[type.subhead, { color: c.text, flex: 1 }]}>You’re signed in. Your progress is saved to your account.</Text>
        </Card>
      ) : null}
      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <View style={[styles.avatar, { backgroundColor: c.accentSoft }]}>
          <Text style={[type.largeTitle, { color: c.accent }]}>{a.email[0].toUpperCase()}</Text>
        </View>
        <Text numberOfLines={1} style={[type.title3, { color: c.text, marginTop: 10, maxWidth: '100%' }]}>{a.email}</Text>
        <View style={[styles.pill, { backgroundColor: a.emailVerified ? c.accentSoft : c.warmSoft }]}>
          <Ionicons name={a.emailVerified ? 'shield-checkmark' : 'alert-circle-outline'} size={13} color={a.emailVerified ? c.accent : c.warm} />
          <Text style={[type.caption, { color: a.emailVerified ? c.accent : c.warm, fontWeight: '600' }]}>{a.emailVerified ? 'Email verified' : 'Email not verified'}</Text>
        </View>
      </View>
      {!a.emailVerified ? (
        <Card tint="sun" onPress={() => navigation.navigate('VerifyEmail', { email: a.email, later: true })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <Ionicons name="mail-unread-outline" size={22} color={c.warm} />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>Verify your email</Text>
            <Text style={[type.footnote, { color: c.secondary }]}>So you can always get back into your account.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.text} />
        </Card>
      ) : null}
      <Group title="Sign-in">
        <ListRow icon="key-outline" title={a.hasPassword ? 'Change password' : 'Set a password'} sub={`Ways to sign in: ${methods}`} onPress={() => navigation.navigate('ChangePassword')} last />
      </Group>
      <Group title="Your privacy">
        <ListRow icon="hand-left-outline" tint="mint" title="Privacy choices" sub="Analytics and emails" onPress={() => navigation.navigate('PrivacyChoices')} />
        <ListRow icon="folder-open-outline" tint="sky" title="Your data" sub="Download or delete everything" onPress={() => navigation.navigate('YourData')} last />
      </Group>
      <FormError message={out.error} />
      {confirmOut ? (
        <Card style={{ marginBottom: 12 }}>
          <Text style={[type.headline, { color: c.text }]}>Sign out of {a.email}?</Text>
          <Text style={[type.footnote, { color: c.secondary, marginTop: 4 }]}>Your progress stays in your account. This phone goes back to the login screen.</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <Button variant="outline" title="Cancel" onPress={() => setConfirmOut(false)} style={{ flex: 1 }} />
            <Button title={out.busy ? 'Signing out…' : 'Sign out'} disabled={out.busy} onPress={() => out.run(s.signOut)} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : (
        <Button variant="outline" icon="log-out-outline" title="Sign out" onPress={() => setConfirmOut(true)} />
      )}
    </Page>
  );
}

/* ---------- Privacy choices (F40 consent, F44 analytics, F46 emails) ---------- */
export function PrivacyChoices({ navigation }) {
  const { c } = useTheme();
  const s = useStore();
  const [view, setView] = useState(null);
  const [history, setHistory] = useState(null);
  const { busy, error, run } = useAction();

  const load = useCallback(() => run(async () => setView(await api.consent())), [run]);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (purpose, granted) =>
    run(async () => {
      Haptics.selectionAsync();
      setView(await api.setConsent(purpose, granted, view.policyVersion));
      if (purpose === 'analytics') setAnalyticsConsent(granted); // starts or stops PostHog (analytics.js)
      if (history) setHistory((await api.consentHistory()).history);
    });

  // Only a choice the person can't make looks faded; while one is saving the others just wait.
  const sw = (label, v, onChange, disabled) => (
    <Toggle label={label} dark={c.dark} value={!!v} disabled={disabled} onChange={(x) => !busy && onChange(x)} />
  );
  const cons = view?.consents;

  return (
    <Page>
      <TopBar title="Privacy choices" />
      <P style={{ marginBottom: 18, marginTop: 4 }}>You decide what Soothely may do with your data. Change these anytime.</P>
      <FormError message={error} />
      {view?.needsPrivacyConsent && s.isMember ? (
        <Card tint="sun" style={{ marginBottom: 16 }}>
          <Text style={[type.headline, { color: c.text }]}>Our privacy policy has changed</Text>
          <Text style={[type.footnote, { color: c.secondary, marginTop: 4 }]}>Please read the new version and agree to keep using your account.</Text>
          <Button title="Read and agree" onPress={() => set('privacy', true)} style={{ marginTop: 12 }} />
        </Card>
      ) : null}
      {!view ? (
        <Card><Text style={[type.subhead, { color: c.secondary }]}>Loading your choices…</Text></Card>
      ) : (
        <>
          <Group title="Optional">
            <ListRow
              icon="analytics-outline"
              tint="sky"
              title="Help improve Soothely"
              sub="Share anonymous usage stats (which screens are used). Never what you write or how you feel."
              right={sw('Help improve Soothely', cons.analytics.granted, (v) => set('analytics', v))}
            />
            {/* Separate from usage stats (DPDP: one purpose per consent). Off until the person says yes. */}
            <ListRow
              icon="flask-outline"
              tint="mint"
              title="Help mental-health research"
              sub="Let your check-ins and practice history be studied together with everyone else's, with your name, email and account removed. Never shared or sold. Turn it off any time."
              right={sw('Help mental-health research', cons.research?.granted, (v) => set('research', v), !cons.research)}
            />
            <ListRow
              icon="mail-outline"
              tint="sun"
              title="Tips and offers by email"
              sub={s.isMember ? 'Occasional news and new practices. Unsubscribe from any email.' : 'Sign in to choose emails.'}
              right={sw('Tips and offers by email', cons.marketing_email.granted, (v) => set('marketing_email', v), !s.isMember)}
              last
            />
          </Group>
          <Group title="Required to use an account">
            <ListRow
              icon="document-text-outline"
              tint="mint"
              title="Privacy Policy and Terms"
              sub={cons.privacy.granted ? `Agreed ${when(cons.privacy.at)} · version ${cons.privacy.version}` : 'Agreed when you create an account'}
              right={<View />}
              last
            />
          </Group>
          <Notice icon="information-circle-outline">To withdraw your agreement to the privacy policy, delete your account in Your data. Your health answers are never used for ads.</Notice>
          {history ? (
            <Group title="History of your choices">
              {history.length ? history.map((h, i) => (
                <ListRow
                  key={`${h.purpose}-${h.at}-${i}`}
                  icon={h.granted ? 'checkmark-circle-outline' : 'close-circle-outline'}
                  tint={h.granted ? 'mint' : 'rose'}
                  title={`${{ privacy: 'Privacy policy', analytics: 'Usage stats', research: 'Research', marketing_email: 'Emails' }[h.purpose]}: ${h.granted ? 'yes' : 'no'}`}
                  sub={when(h.at)}
                  right={<View />}
                  last={i === history.length - 1}
                />
              )) : <ListRow title="No choices recorded yet" right={<View />} last />}
            </Group>
          ) : (
            <Button variant="text" title="See the history of your choices" onPress={() => run(async () => setHistory((await api.consentHistory()).history))} />
          )}
        </>
      )}
    </Page>
  );
}

/* ---------- Your data: download (F12) and delete (F11) ---------- */
export function YourData({ navigation }) {
  const { c } = useTheme();
  const s = useStore();
  const { busy, error, run } = useAction();
  const [exported, setExported] = useState(null);

  const download = () =>
    run(async () => {
      const [data, eveningAnswersOnThisPhone] = await Promise.all([api.exportData(), loadEvenings()]);
      const text = JSON.stringify({ ...data, eveningAnswersOnThisPhone }, null, 2);
      const name = `soothely-export-${new Date().toISOString().slice(0, 10)}.json`;
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        const link = Object.assign(document.createElement('a'), { href: url, download: name });
        link.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ title: name, message: text });
      }
      setExported(name);
    });

  return (
    <Page>
      <TopBar title="Your data" />
      <P style={{ marginBottom: 18, marginTop: 4 }}>It’s your data. Take a copy or delete it, whenever you like.</P>
      <FormError message={error} />
      <Card style={{ marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Badge icon="download-outline" tint="sky" />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>Download your data</Text>
            <Text style={[type.footnote, { color: c.secondary }]}>One file with your profile, favourites, history and privacy choices.</Text>
          </View>
        </View>
        {s.isMember ? (
          <Button variant="outline" title={busy ? 'Preparing…' : exported ? 'Download again' : 'Download my data'} disabled={busy} onPress={download} style={{ marginTop: 14 }} />
        ) : (
          <Text style={[type.footnote, { color: c.secondary, marginTop: 12 }]}>Sign in or create an account to download a copy of your data.</Text>
        )}
        {exported ? <Text style={[type.footnote, { color: c.accent, marginTop: 10 }]}>Ready: {exported}</Text> : null}
      </Card>
      <Card>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Badge icon="trash-outline" tint="rose" />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>{s.isMember ? 'Delete your account' : 'Delete your data'}</Text>
            <Text style={[type.footnote, { color: c.secondary }]}>Removes everything Soothely holds about you. This can’t be undone.</Text>
          </View>
        </View>
        <Press onPress={() => navigation.navigate('DeleteAccount')} accessibilityRole="button" style={[styles.danger, { borderColor: c.danger }]}>
          <Text style={[type.headline, { color: c.danger }]}>{s.isMember ? 'Delete account' : 'Delete my data'}</Text>
        </Press>
      </Card>
      <Text style={[type.footnote, { color: c.tertiary, marginTop: 16, textAlign: 'center' }]}>You can also delete your account from the website, without the app.</Text>
    </Page>
  );
}

export function DeleteAccount() {
  const { c } = useTheme();
  const s = useStore();
  const { busy, error, run } = useAction();
  const [typed, setTyped] = useState('');
  const ok = typed.trim().toUpperCase() === 'DELETE';
  return (
    <Page footer={
      <Press onPress={() => ok && run(s.deleteAccount)} disabled={!ok || busy} accessibilityRole="button" style={[styles.deleteBtn, { backgroundColor: c.danger, opacity: ok && !busy ? 1 : 0.4 }]}>
        <Text style={[type.headline, { color: '#FFFFFF' }]}>{busy ? 'Deleting…' : 'Delete permanently'}</Text>
      </Press>
    }>
      <TopBar title={s.isMember ? 'Delete account' : 'Delete your data'} />
      <View style={{ alignItems: 'center', marginTop: 6 }}><Badge icon="trash-outline" tint="rose" size={72} /></View>
      <H style={{ marginTop: 14 }}>This can’t be undone</H>
      <P style={{ marginTop: 6, marginBottom: 18 }}>We’ll delete straight away:</P>
      <Card style={{ gap: 10, marginBottom: 18 }}>
        {[
          s.isMember ? `Your account (${s.account?.email})` : 'Your guest profile',
          'Your answers, look and settings',
          'Favourites, check-ins, sessions and walks',
          'Your evening answers on this phone',
          'Your privacy choices',
        ].map((t) => (
          <View key={t} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Ionicons name="close-circle" size={18} color={c.danger} />
            <Text style={[type.subhead, { color: c.text, flex: 1 }]}>{t}</Text>
          </View>
        ))}
      </Card>
      <FormError message={error} />
      <Text style={[type.footnote, { color: c.secondary, fontWeight: '600', marginBottom: 6, marginLeft: 2 }]}>Type DELETE to confirm</Text>
      <TextInput
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="DELETE"
        placeholderTextColor={c.tertiary}
        selectionColor={c.danger}
        style={[type.body, styles.input, { color: c.text, backgroundColor: c.card, borderColor: ok ? c.danger : c.separator }]}
      />
      <Text style={[type.footnote, { color: c.tertiary, marginTop: 10 }]}>We keep only an anonymous note that a deletion happened, as the law requires. If you need support right now, helplines stay free to call.</Text>
    </Page>
  );
}

/* ---------- Reminders (F39: times the person picks) ---------- */
const TIMES = ['07:00', '08:00', '09:00', '10:30', '12:30', '14:00', '16:00', '18:00', '19:30', '20:30', '21:30', '22:00'];
const MAX_TIMES = 3;
const label12 = (t) => {
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

export function Reminders() {
  const { c } = useTheme();
  const s = useStore();
  const [sent, setSent] = useState(null);
  // Reminders can be on in the app while the phone blocks notifications (turned off later in
  // system settings). Check on open and whenever the person comes back from settings.
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const check = () => Notifications.getPermissionsAsync().then((p) => setAllowed(!!p.granted)).catch(() => {});
    check();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && check());
    return () => sub.remove();
  }, []);
  const picked = s.reminderTimes;
  const toggle = (t) => {
    Haptics.selectionAsync();
    if (picked.includes(t)) return s.setReminderTimes(picked.filter((x) => x !== t));
    if (picked.length >= MAX_TIMES) return undefined;
    return s.setReminderTimes([...picked, t]);
  };
  return (
    <Page>
      <TopBar title="My Reminders" />
      <P style={{ marginBottom: 18, marginTop: 4 }}>Gentle nudges at times that suit you: a check-in in the morning, a wind-down at night.</P>
      <Group>
        <ListRow
          icon="notifications-outline"
          tint="sun"
          title="Reminders & tips"
          sub={s.reminders ? `${picked.length} a day` : 'Off'}
          right={<Toggle label="Reminders and tips" dark={c.dark} value={s.reminders} onChange={async (v) => {
            Haptics.selectionAsync();
            if (!v) return s.setReminders(false);
            // Turning on asks for permission now; if the phone blocks it, open the app's settings page.
            const ok = await ensureNotifications();
            s.setReminders(ok);
            if (!ok && notificationsBlocked()) Linking.openSettings();
            return undefined;
          }} />}
          last
        />
      </Group>
      {s.reminders && !allowed ? (
        <Card tint="sun" style={{ marginBottom: 14, gap: 10 }}>
          <Text style={[type.subhead, { color: c.text }]}>Notifications are off for Soothely on this phone, so reminders can’t appear.</Text>
          <Button variant="outline" icon="settings-outline" title="Open phone settings" onPress={() => Linking.openSettings()} />
        </Card>
      ) : null}
      {s.reminders ? (
        <>
          <Text style={[type.footnote, { color: c.secondary, fontWeight: '600', marginLeft: 4, marginBottom: 10 }]}>Pick up to {MAX_TIMES} times</Text>
          <View style={styles.times}>
            {TIMES.map((t) => {
              const on = picked.includes(t);
              const full = !on && picked.length >= MAX_TIMES;
              return (
                <Press key={t} onPress={() => toggle(t)} disabled={full} accessibilityRole="checkbox" accessibilityLabel={label12(t)} accessibilityState={{ checked: on, disabled: full }} style={[styles.time, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.separator, opacity: full ? 0.45 : 1 }]}>
                  <Text style={[type.subhead, { color: on ? c.onAccent : c.text, fontWeight: '600' }]}>{label12(t)}</Text>
                </Press>
              );
            })}
          </View>
          {!picked.length ? <Notice icon="alert-circle-outline">Pick at least one time, or switch reminders off.</Notice> : null}
          <Card tint="lilac" style={{ marginTop: 6, marginBottom: 24, flexDirection: 'row', gap: 12 }}>
            <Ionicons name="sparkles-outline" size={20} color={c.accent} />
            <Text style={[type.subhead, { color: c.text, flex: 1 }]}>Morning reminders suggest a check-in or affirmation; evening ones suggest winding down.</Text>
          </Card>
          <Group>
            <ListRow icon="paper-plane-outline" tint="lilac" title={sent === false ? 'Allow notifications first' : sent ? 'Sample sent' : 'Send a sample reminder'} sub="See how they look on your phone" onPress={async () => setSent(await sendSampleNudge(s.displayName))} last />
          </Group>
        </>
      ) : null}
    </Page>
  );
}

/* ---------- F4: blocked for under-18s. The crisis path stays open. ---------- */
export function AgeBlocked() {
  const SCENES = useScenes();
  const s = useStore();
  const insets = useSafeAreaInsets();
  const S = SCENES.mist;
  const tele = s.helplines.find((h) => h.number === '14416') || s.helplines[0];
  // F4 / BR-02: the 18+ gate with "under 18" chosen. Blocks entry but still offers Tele-MANAS.
  return (
    <View style={{ flex: 1, backgroundColor: S.sky0 }}>
      <Sea scene={S} base={700} amp={4} freq={1.4} speed={0.8} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 60, paddingHorizontal: PAD, paddingBottom: insets.bottom + 30 }}>
        <Poster size="d2" color={S.fg}>first, <B>how old are you?</B></Poster>
        <Small color={S.fg2} style={{ marginTop: 8, marginBottom: 22 }}>Soothely is made for adults. This only keeps the app safe.</Small>
        <PickList scene={S} options={[['u18', 'under 18']]} value="u18" onChange={() => {}} />
        <View style={styles.block}>
          <Text style={{ fontFamily: FONT.sansSemi, fontSize: 16, color: COLORS.moon }}>Soothely is for people 18 and over.</Text>
          <Text style={{ fontFamily: FONT.sans, fontSize: 13, lineHeight: 18, color: '#B4BECC', marginTop: 4 }}>
            If you need to talk to someone now, {tele.name} is free and always open.
          </Text>
          <Press haptic onPress={() => Linking.openURL(`tel:${tele.number}`)} accessibilityRole="button" accessibilityLabel={`Call ${tele.name}, ${tele.number}`} style={styles.callb}>
            <Icon name="phone" size={16} color="#FFFFFF" strokeWidth={1.9} />
            <Text style={{ fontFamily: FONT.sansSemi, fontSize: 14, color: '#FFFFFF' }}>{`call ${tele.display || tele.number}`}</Text>
          </Press>
        </View>
        <TextButton title="I chose the wrong answer" color={S.fg} underline onPress={() => s.setAgeBlocked(false)} style={{ marginTop: 18 }} />
      </ScrollView>
    </View>
  );
}

/* ---------- Static mode only ---------- */
export function DemoTools({ navigation }) {
  const { c } = useTheme();
  const s = useStore();
  const [done, setDone] = useState(false);
  if (!isStatic) return null;
  const inHalfAnHour = new Date(Date.now() + 30 * 60 * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const preview = (kind, extra = {}) => s.setAppStatus({ kind, preview: true, ...extra });
  return (
    <>
      <Group title="Demo mode: preview status pages">
        <ListRow icon="construct-outline" title="Under maintenance" onPress={() => preview('maintenance', { until: inHalfAnHour })} />
        <ListRow icon="cloud-offline-outline" title="No internet" onPress={() => preview('offline')} />
        <ListRow icon="arrow-up-circle-outline" title="Update required" onPress={() => preview('update')} />
        <ListRow icon="bandage-outline" title="Something went wrong" onPress={() => preview('error')} />
        <ListRow icon="shield-outline" title="Rooted or jailbroken phone" onPress={() => preview('rooted')} />
        <ListRow icon="compass-outline" title="Page not found" onPress={() => navigation.navigate('NotFound')} last />
      </Group>
      <Group title="Demo mode (static app, no server)">
        <ListRow
          icon="refresh-outline"
          tint="sun"
          title={done ? 'Sample data reset' : 'Reset sample data'}
          sub="Clears accounts made in demo mode. Sample login: demo@soothely.app / calm-password-1"
          onPress={async () => { await resetStaticData(); setDone(true); }}
          right={<Ionicons name="flask-outline" size={18} color={c.tertiary} />}
          last
        />
      </Group>
    </>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 16, padding: 16, borderRadius: 14, backgroundColor: COLORS.night },
  callb: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, marginTop: 12, height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: COLORS.beacon },
  avatar: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, marginTop: 8 },
  danger: { height: 48, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  deleteBtn: { height: 50, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  input: { height: 52, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: 16, letterSpacing: 2 },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  time: { paddingHorizontal: 14, height: 42, borderRadius: radius.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
