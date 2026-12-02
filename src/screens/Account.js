import { useState } from 'react';
import { Linking, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Turtle from '../components/Turtle';
import { LookGrid, ModeSwitch } from '../components/ThemePicker';
import Press from '../components/Press';
import { Badge, Button, Card, Group, H, ListRow, P, Page, Steps, TopBar } from '../components/ui';
import { useStore } from '../store';
import { radius, shadow, type, useTheme } from '../theme';
import { AFFIRMATIONS, BREATHS, FEELINGS, GROUNDING } from '../content';
import { GOALS, HELPS, goalLabel } from '../options';
import { DemoTools } from './Privacy';

/* ---------- Get Support ---------- */
export function Support({ navigation }) {
  const { c } = useTheme();
  const call = (n) => Linking.openURL(`tel:${n}`);
  const rows = [
    { icon: 'call', tint: 'rose', title: 'Call Emergency Services (112)', sub: 'For any urgent safety concern or immediate help in India.', on: () => call('112') },
    { icon: 'headset', tint: 'lilac', title: 'Mental Health Helplines', sub: 'Talk to a trained professional, anytime.', on: () => navigation.navigate('Helplines') },
    { icon: 'people', tint: 'mint', title: 'Reach Out to Someone You Trust', sub: 'A friend, family member or colleague can support you right now.', on: () => Linking.openURL('sms:') },
    { icon: 'flower', tint: 'sun', title: 'Try a Grounding Exercise', sub: 'A simple, quick exercise to feel calmer in the moment.', on: () => navigation.navigate('Grounding') },
  ];
  return (
    <Page>
      <TopBar title="Get Support" />
      <View style={styles.supportHead}>
        <View style={{ flex: 1 }}>
          <Text style={[type.largeTitle, { color: c.text, fontSize: 28 }]}>You don’t have to face this alone.</Text>
          <Text style={[type.subhead, { color: c.secondary, marginTop: 8 }]}>Here are some ways to get immediate support and feel safer.</Text>
        </View>
        <Turtle size={100} />
      </View>
      {rows.map((r) => (
        <Card key={r.title} tint={r.tint} onPress={r.on} style={styles.supportRow}>
          <View style={[styles.supportIcon, { backgroundColor: c.card }]}>
            <Ionicons name={r.icon} size={24} color={c.tints[r.tint].fg} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>{r.title}</Text>
            <Text style={[type.footnote, { color: c.secondary, marginTop: 2 }]}>{r.sub}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={c.text} />
        </Card>
      ))}
      <View style={{ height: 80 }} />
    </Page>
  );
}

export function Helplines() {
  const { c } = useTheme();
  const s = useStore();
  return (
    <Page>
      <TopBar title="Helplines" />
      <P style={{ marginBottom: 20, marginTop: 6 }}>Free, confidential and available in India. Tap to call.</P>
      {s.helplines.map((h) => (
        <Card key={h.number} onPress={() => Linking.openURL(`tel:${h.number}`)} style={[styles.supportRow, { marginBottom: 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>{h.name}</Text>
            <Text style={[type.title3, { color: c.accent, marginTop: 2 }]}>{h.display || h.number}</Text>
            <Text style={[type.footnote, { color: c.secondary }]}>{h.note}</Text>
          </View>
          <View style={[styles.callBtn, { backgroundColor: c.accent }]}>
            <Ionicons name="call" size={22} color={c.onAccent} />
          </View>
        </Card>
      ))}
      <Card tint="lilac" style={{ marginTop: 8 }}>
        <Text style={[type.footnote, { color: c.secondary }]}>Outside India? Contact your local emergency number, or search “crisis helpline” with your country name.</Text>
      </Card>
    </Page>
  );
}

export function Grounding({ navigation }) {
  const { c } = useTheme();
  const [i, setI] = useState(0);
  const [taps, setTaps] = useState(0);
  const g = GROUNDING[i];
  const last = i === GROUNDING.length - 1;
  const ready = taps >= g.n;
  const next = () => {
    if (last) return navigation.replace('Complete', {});
    setI(i + 1);
    setTaps(0);
  };
  return (
    <Page scroll={false} footer={<Button title={last ? 'Finish' : 'Next'} disabled={!ready} onPress={next} />}>
      <TopBar title="5-4-3-2-1 Grounding" />
      <Steps total={5} index={i} style={{ marginHorizontal: 30, marginTop: 4 }} />
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: 60 }}>
        <Badge icon={g.icon} tint="lilac" size={110} />
        <H size="largeTitle" style={{ marginTop: 22 }}>Notice {g.n} {g.sense}</H>
        <P style={{ marginTop: 8 }}>Take your time. Tap a circle each time you notice one.</P>
        <View style={styles.tapRow}>
          {Array.from({ length: g.n }).map((_, k) => {
            const on = k < taps;
            return (
              <Press
                key={`${i}-${k}`}
                scaleTo={0.85}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setTaps(Math.max(taps, k + 1)); }}
                style={[styles.tap, { backgroundColor: on ? c.accent : c.card, borderColor: c.accent }]}
              >
                {on ? <Ionicons name="checkmark" size={22} color={c.onAccent} /> : null}
              </Press>
            );
          })}
        </View>
      </View>
    </Page>
  );
}

/* ---------- Saved (tab) ---------- */
export function Saved({ nav }) {
  const { c } = useTheme();
  const s = useStore();
  const feelings = FEELINGS.filter((f) => s.isSaved(f.key));
  const breaths = BREATHS.filter((b) => s.isSaved(b.key));
  const affs = AFFIRMATIONS.map((a, i) => [a, `aff-${i}`]).filter(([, id]) => s.isSaved(id));
  const empty = !feelings.length && !breaths.length && !affs.length;
  return (
    <View>
      <Text style={[type.largeTitle, { color: c.text, marginTop: 6 }]}>Saved</Text>
      <Text style={[type.subhead, { color: c.secondary, marginTop: 4, marginBottom: 20 }]}>Your favourite practices, ready when you need them.</Text>
      {empty ? (
        <Card style={{ alignItems: 'center', paddingVertical: 30 }}>
          <Turtle size={110} />
          <Text style={[type.headline, { color: c.text, marginTop: 12 }]}>Nothing saved yet</Text>
          <Text style={[type.footnote, { color: c.secondary, marginTop: 4, textAlign: 'center' }]}>Tap the heart on any practice to keep it here.</Text>
        </Card>
      ) : null}
      {feelings.length ? (
        <Group title="My Journeys">
          {feelings.map((f, i) => (
            <ListRow key={f.key} icon={f.icon} tint={f.tint} title={f.reset} sub="Audio Journey · 10 min" last={i === feelings.length - 1} onPress={() => nav.navigate('AudioJourney', { k: f.key })} />
          ))}
        </Group>
      ) : null}
      {breaths.length ? (
        <Group title="Breathing">
          {breaths.map((b, i) => (
            <ListRow key={b.key} icon={b.icon} tint={b.tint} title={b.name} sub={b.desc} last={i === breaths.length - 1} onPress={() => nav.navigate('BreatheSession', { k: b.key })} />
          ))}
        </Group>
      ) : null}
      {affs.length ? (
        <Group title="Affirmations">
          {affs.map(([a, id], i) => (
            <ListRow
              key={id}
              icon="sunny-outline"
              tint="sun"
              title={a}
              last={i === affs.length - 1}
              right={<Press haptic onPress={() => s.toggleSaved(id)}><Ionicons name="heart" size={22} color={c.accent} /></Press>}
            />
          ))}
        </Group>
      ) : null}
    </View>
  );
}

/* ---------- Profile (tab) ---------- */
export function Profile({ nav }) {
  const { c } = useTheme();
  const s = useStore();
  return (
    <View>
      <View style={styles.profileTop}>
        <Text style={[type.largeTitle, { color: c.text }]}>Profile</Text>
        <Press haptic scaleTo={0.9} onPress={() => nav.navigate('Settings')} style={[styles.gear, { backgroundColor: c.card }, { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }]} accessibilityLabel="Settings">
          <Ionicons name="settings-outline" size={20} color={c.text} />
        </Press>
      </View>
      <View style={{ alignItems: 'center', marginTop: 4 }}>
        <Turtle size={140} />
        <Text style={[type.title, { color: c.text, marginTop: 10 }]}>Hi, {s.displayName}!</Text>
        <Text style={[type.subhead, { color: c.secondary, marginTop: 4, textAlign: 'center' }]}>Your space for calm, comfort and emotional balance.</Text>
      </View>
      <View style={{ height: 22 }} />
      {s.isMember ? (
        <Card onPress={() => nav.navigate('Account')} style={styles.accountCard}>
          <View style={[styles.initial, { backgroundColor: c.accentSoft }]}>
            <Text style={[type.headline, { color: c.accent }]}>{s.account.email[0].toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]} numberOfLines={1}>{s.account.email}</Text>
            <Text style={[type.footnote, { color: s.account.emailVerified ? c.secondary : c.warm }]}>{s.account.emailVerified ? 'Progress saved to your account' : 'Verify your email'}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.tertiary} />
        </Card>
      ) : (
        <Card tint="lilac" onPress={() => nav.navigate('SignIn')} style={styles.accountCard}>
          <Ionicons name="cloud-upload-outline" size={24} color={c.accent} />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>Save your progress</Text>
            <Text style={[type.footnote, { color: c.secondary }]}>Create a free account or log in</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.text} />
        </Card>
      )}
      <Group>
        <ListRow icon="person-outline" title="My Details" sub="Name, preferences and more" onPress={() => nav.navigate('MyDetails')} />
        <ListRow icon="bar-chart-outline" tint="mint" title="My Journey" sub="A look at your time with Soothely" onPress={() => nav.navigate('MyJourney')} />
        <ListRow icon="heart-outline" tint="rose" title="My Favourites" sub="Saved affirmations and practices" onPress={() => nav.setTab('saved')} />
        <ListRow icon="notifications-outline" tint="sun" title="My Reminders" sub="Set gentle nudges for your wellness" last onPress={() => nav.navigate('Reminders')} />
      </Group>
      <Card tint="lilac" style={{ flexDirection: 'row', gap: 12 }}>
        <Ionicons name="chatbubble-ellipses-outline" size={22} color={c.accent} />
        <Text style={[type.callout, { color: c.text, fontStyle: 'italic', flex: 1 }]}>Progress isn’t about being perfect, it’s about showing up for yourself.</Text>
      </Card>
    </View>
  );
}

export function MyDetails({ navigation }) {
  const { c } = useTheme();
  const s = useStore();
  const [name, setName] = useState(s.name);
  const [goal, setGoal] = useState(s.goal);
  const [helps, setHelps] = useState(s.helps);
  const [voice, setVoice] = useState(s.voice);
  const [open, setOpen] = useState(false);
  const save = () => {
    s.setName(name); s.setGoal(goal); s.setHelps(helps); s.setVoice(voice);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    navigation.goBack();
  };
  const label = (t) => <Text style={[type.headline, { color: c.text, marginTop: 22, marginBottom: 10 }]}>{t}</Text>;
  return (
    <Page footer={<Button title="Save Changes" onPress={save} />}>
      <TopBar title="My Details" />
      <View style={{ alignItems: 'center' }}>
        <View style={[styles.avatar, { backgroundColor: c.accentSoft }]}>
          <Turtle size={100} />
        </View>
      </View>
      {label('How should we address you?')}
      <TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={c.tertiary} selectionColor={c.accent} style={[type.body, styles.field, { color: c.text, backgroundColor: c.card, borderColor: c.separator }]} />
      {label('What brings you to Soothely?')}
      <Press onPress={() => setOpen(!open)} style={[styles.field, styles.select, { backgroundColor: c.card, borderColor: open ? c.accent : c.separator }]}>
        <Text style={[type.body, { color: goal ? c.text : c.tertiary }]}>{goalLabel(goal)}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={c.secondary} />
      </Press>
      {open ? (
        <View style={[styles.menu, { backgroundColor: c.card }, { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}>
          {GOALS.map(([k, , g]) => (
            <Press key={k} haptic onPress={() => { setGoal(k); setOpen(false); }} style={styles.menuItem}>
              <Text style={[type.body, { color: k === goal ? c.accent : c.text, flex: 1 }]}>{g}</Text>
              {k === goal ? <Ionicons name="checkmark" size={20} color={c.accent} /> : null}
            </Press>
          ))}
        </View>
      ) : null}
      {label('What usually helps you feel better?')}
      <View style={styles.wrap}>
        {HELPS.map(([k, icon, t]) => {
          const on = helps.includes(k);
          return (
            <Press key={k} haptic scaleTo={0.95} onPress={() => setHelps((h) => (on ? h.filter((x) => x !== k) : [...h, k]))} style={[styles.pill, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.separator }]}>
              <Ionicons name={icon} size={18} color={on ? c.onAccent : c.accent} />
              <Text style={[type.subhead, { color: on ? c.onAccent : c.text, fontWeight: '600' }]}>{t}</Text>
            </Press>
          );
        })}
      </View>
      {label('Voice preference for guided experiences')}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[['male', 'male', 'Male'], ['female', 'female', 'Female'], ['any', 'play-circle-outline', 'Neutral']].map(([k, icon, t]) => {
          const on = voice === k;
          return (
            <Press key={k} haptic scaleTo={0.95} onPress={() => setVoice(k)} style={[styles.voice, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.separator }]}>
              <Ionicons name={icon} size={20} color={on ? c.onAccent : c.accent} />
              <Text style={[type.subhead, { color: on ? c.onAccent : c.text, fontWeight: '600', marginTop: 4 }]}>{t}</Text>
            </Press>
          );
        })}
      </View>
    </Page>
  );
}

export function MyJourney() {
  const { c } = useTheme();
  const s = useStore();
  const week = [2, 3, 1, 4, 3, 5, 4];
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return (
    <Page>
      <TopBar title="My Journey" />
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 6 }}>
        {[['flame', 'sun', '6', 'day streak'], ['checkmark-done', 'mint', String(s.sessions), 'resets done'], ['time', 'lilac', '48', 'calm minutes']].map(([icon, tint, v, l]) => (
          <Card key={l} style={{ flex: 1, padding: 14 }}>
            <Ionicons name={icon} size={20} color={c.tints[tint].fg} />
            <Text style={[type.title, { color: c.text, marginTop: 8 }]}>{v}</Text>
            <Text style={[type.caption, { color: c.secondary }]}>{l}</Text>
          </Card>
        ))}
      </View>
      <Card style={{ marginTop: 14 }}>
        <Text style={[type.headline, { color: c.text }]}>This week</Text>
        <Text style={[type.footnote, { color: c.secondary }]}>Moments you made time for yourself</Text>
        <View style={styles.chart}>
          {week.map((v, i) => (
            <View key={i} style={{ alignItems: 'center', flex: 1 }}>
              <View style={[styles.barTrack, { backgroundColor: c.accentSoft }]}>
                <View style={{ height: `${(v / 5) * 100}%`, backgroundColor: c.accent, borderRadius: 8 }} />
              </View>
              <Text style={[type.caption, { color: c.secondary, marginTop: 6 }]}>{days[i]}</Text>
            </View>
          ))}
        </View>
      </Card>
      <Card tint="mint" style={{ marginTop: 14, flexDirection: 'row', gap: 12 }}>
        <Ionicons name="bulb-outline" size={20} color={c.tints.mint.fg} />
        <Text style={[type.subhead, { color: c.text, flex: 1 }]}>You reached for Breathe most this week. Saturday was your calmest day.</Text>
      </Card>
    </Page>
  );
}

/* ---------- Settings ---------- */
export function Settings({ navigation }) {
  const { c } = useTheme();
  const s = useStore();
  const sw = (v, set) => <Switch value={v} onValueChange={(x) => { Haptics.selectionAsync(); set(x); }} trackColor={{ true: c.accent, false: c.line }} thumbColor={c.card} activeThumbColor={c.card} />;
  return (
    <Page>
      <TopBar title="Settings" />
      <Text style={[type.footnote, styles.groupLabel, { color: c.secondary }]}>Look</Text>
      <LookGrid />
      <Text style={[type.footnote, styles.groupLabel, { color: c.secondary, marginTop: 22 }]}>Appearance</Text>
      <ModeSwitch />
      <View style={{ height: 22 }} />
      <Group title="App Experience">
        <ListRow icon="leaf-outline" title="Experience Mode" sub={s.mode === 'audio' ? 'Audio Journey (default)' : 'Step-by-Step'} onPress={() => s.setMode(s.mode === 'audio' ? 'steps' : 'audio')} right={<Text style={[type.footnote, { color: c.accent, fontWeight: '600' }]}>Switch</Text>} />
        <ListRow icon="musical-note-outline" tint="sky" title="Background Music" sub="Soothely theme, pauses during voice journeys" right={sw(s.music, s.setMusic)} />
        <ListRow icon="notifications-outline" tint="sun" title="Reminders & tips" sub={s.reminders ? `On · ${s.reminderTimes.length} a day` : 'Off'} onPress={() => navigation.navigate('Reminders')} last />
      </Group>
      <Group title="Account & Privacy">
        {s.isMember ? (
          <ListRow icon="person-circle-outline" title="Account" sub={s.account.email} onPress={() => navigation.navigate('Account')} />
        ) : (
          <ListRow icon="person-add-outline" title="Create account or log in" sub="Save your progress across phones" onPress={() => navigation.navigate('SignIn')} />
        )}
        <ListRow icon="person-outline" title="My Details" sub="Name and preferences" onPress={() => navigation.navigate('MyDetails')} />
        <ListRow icon="hand-left-outline" tint="mint" title="Privacy choices" sub="Analytics and emails" onPress={() => navigation.navigate('PrivacyChoices')} />
        <ListRow icon="folder-open-outline" tint="sky" title="Your data" sub="Download or delete" onPress={() => navigation.navigate('YourData')} last />
      </Group>
      <Group title="More">
        <ListRow icon="download-outline" tint="sky" title="Download Resources" sub="Offline audio (optional)" />
        <ListRow icon="globe-outline" tint="mint" title="Language" sub="English" />
        <ListRow icon="help-buoy-outline" tint="rose" title="Support & About" sub="Help, contact and version" onPress={() => navigation.navigate('About')} last />
      </Group>
      <DemoTools navigation={navigation} />
    </Page>
  );
}

export function About({ navigation }) {
  const { c } = useTheme();
  return (
    <Page>
      <TopBar title="Support & About" />
      <Card tint="rose" style={{ marginTop: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Turtle size={110} />
          <View style={{ flex: 1 }}>
            <Text style={[type.title3, { color: c.text }]}>Need a Hand?</Text>
            <Text style={[type.footnote, { color: c.secondary, marginTop: 2 }]}>You’re not alone. Get support whenever you need it.</Text>
          </View>
        </View>
        <Button title="Get Support" icon="call" onPress={() => navigation.navigate('Support')} style={{ marginTop: 14 }} />
      </Card>
      <View style={{ height: 18 }} />
      <Group>
        <ListRow icon="chatbubbles-outline" title="Help & FAQs" />
        <ListRow icon="mail-outline" tint="sky" title="Contact Us" />
        <ListRow icon="star-outline" tint="sun" title="Rate Soothely" />
        <ListRow icon="information-circle-outline" tint="mint" title="About Soothely" sub="Version 1.0 (MVP demo)" last right={<View />} />
      </Group>
      <View style={{ height: 120 }} />
    </Page>
  );
}

const styles = StyleSheet.create({
  supportHead: { flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 20 },
  supportRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  supportIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  callBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  tapRow: { flexDirection: 'row', gap: 12, marginTop: 28, flexWrap: 'wrap', justifyContent: 'center' },
  tap: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  accountCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  initial: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  profileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  gear: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 150, height: 150, borderRadius: 75, alignItems: 'center', justifyContent: 'center' },
  field: { height: 54, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: 16 },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  menu: { borderRadius: radius.md, marginTop: 8, overflow: 'hidden' },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 42, borderRadius: radius.pill, borderWidth: 1.5 },
  voice: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.md, borderWidth: 1.5 },
  chart: { flexDirection: 'row', marginTop: 16 },
  barTrack: { width: 20, height: 110, borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  groupLabel: { fontWeight: '600', marginLeft: 4, marginBottom: 7 },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.md, marginBottom: 22 },
  seg: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', height: 42, borderRadius: radius.sm },
});
