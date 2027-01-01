import { useEffect, useState } from 'react';
import { Animated, Easing, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Svg, { Path, Rect } from 'react-native-svg';
import Press from '../components/Press';
import Sea, { Squig } from '../components/Sea';
import { Group, ListRow } from '../components/ui';
import {
  B, Body, Choices, GoButton, Header, Icon, Lines, NAV_H, PAD, Pill, PickList, Poster, RoundButton, Row, Scene, Small, TextButton, Toggle,
} from '../components/v11';
import { useStore } from '../store';
import { COLORS, FONT, useTheme, useScenes } from '../theme';
import { BREATHS, FEELINGS, GROUNDING } from '../content';
import { STATES, stateName } from '../states';
import { useContent, useOptions } from '../live';
import { tideStats, useTides } from '../tides';
import { DemoTools } from './Privacy';
import { isStatic } from '../api';
import { FEATURES } from '../features';
import Sooth from '../components/Sooth';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { STORE_URL } from './Status';
import LICENSES from '../licenses.json';

const isStaticDemo = () => isStatic;

const call = (n) => Linking.openURL(`tel:${n}`);

/* ---------- The lighthouse (F32 to F34, BR-03) ---------- */
// Deep night with a lighthouse beam. Free, offline, never gated. Lighthouse red lives here.
function Lighthouse({ dark }) {
  const sweep = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, { toValue: 1, duration: 3500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sweep, { toValue: 0, duration: 3500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);
  const rotate = sweep.interpolate({ inputRange: [0, 1], outputRange: ['-7deg', '9deg'] });
  return (
    <View pointerEvents="none" style={styles.lhWrap}>
      <Animated.View style={[styles.beam, { transform: [{ translateX: 210 }, { rotate }, { translateX: -210 }] }]}>
        <Svg width={420} height={120} viewBox="0 0 420 120">
          {/* Subtle warm beam in light mode so it never muddies the pale sky. */}
          <Path d="M420 54 0 0v120l420-54z" fill={dark ? '#FFECC8' : '#FEA77A'} opacity={dark ? 0.28 : 0.14} />
        </Svg>
      </Animated.View>
      <Svg width={104} height={228} viewBox="0 0 150 330" style={{ position: 'absolute', right: 4, top: 0 }}>
        <Path d="M52 330 60 112h30l8 218z" fill="#E9E2D6" />
        <Path d="M57.4 190h35.2l1.7 44H55.7zM55.2 260h39.6l1.6 44H53.6zM59.6 130h30.8l1.4 30H58.2z" fill={COLORS.beacon} />
        <Rect x="58" y="80" width="34" height="32" rx="3" fill="#FFE7C2" />
        <Path d="M52 82 75 58l23 24z" fill={COLORS.beacon} />
        <Rect x="50" y="110" width="50" height="6" rx="2" fill="#2B3550" />
      </Svg>
    </View>
  );
}

function HelpNumber({ h, S }) {
  return (
    <Press haptic onPress={() => call(h.number)} accessibilityRole="button" accessibilityLabel={`Call ${h.name}, ${h.number}. ${h.note}`} style={{ marginTop: 16 }}>
      <Text style={[styles.num, { color: S.fg }]}>{h.display || h.number}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, maxWidth: 250 }}>
        <View style={styles.callPill}>
          <Icon name="phone" size={14} color="#FFFFFF" strokeWidth={2} />
          <Text style={{ fontFamily: FONT.sansSemi, fontSize: 13, color: '#FFFFFF' }}>call</Text>
        </View>
        <Small color={S.fg2} style={{ flex: 1, fontSize: 13 }}>{`${h.name} · ${h.note}`}</Small>
      </View>
    </Press>
  );
}

export function Support({ navigation }) {
  const SCENES = useScenes();
  const s = useStore();
  const S = SCENES.night;
  const insets = useSafeAreaInsets();
  const line = S.dark ? 'rgba(244,239,230,0.14)' : 'rgba(18,24,38,0.1)';
  const alt = [
    ['text someone you trust', 'a message is written for you', () => Linking.openURL(`sms:?body=${encodeURIComponent('I’m having a hard time. Can you talk?')}`)],
    ['5-4-3-2-1 grounding', 'come back to the room, one sense at a time', () => navigation.navigate('Grounding')],
    ['more helplines', 'free and confidential · add your state', () => navigation.navigate('Helplines')],
  ];
  return (
    <View style={{ flex: 1, backgroundColor: S.sky0 }}>
      <Sea scene={S} base={600} amp={5} freq={1.2} speed={0.7} stars />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: PAD, paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
        {/* Render the lighthouse behind the headline and helpline numbers so the beam never washes them out. */}
        <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 70, right: 0, left: 0 }}><Lighthouse dark={S.dark} /></View>
        <View style={{ zIndex: 1 }}>
          <Header scene={S} left={<RoundButton scene={S} label="Close" />} help={false} />
          <Poster size="d2" color={S.fg} style={{ marginTop: 14, maxWidth: 220, fontSize: 24, lineHeight: 31, letterSpacing: -0.7 }}>you’re not alone. <B>the lighthouse is always on.</B></Poster>
          {s.helplines.slice(0, 2).map((h) => <HelpNumber key={h.number} h={h} S={S} />)}
          {s.localHelplines.length ? (
            <View style={{ marginTop: 22 }}>
              <Small color={S.fg2} style={styles.stateLabel}>{`in ${stateName(s.homeState)}`}</Small>
              {s.localHelplines.slice(0, 2).map((h) => <HelpNumber key={`${h.state}-${h.number}-${h.name}`} h={h} S={S} />)}
            </View>
          ) : null}
          <View style={{ marginTop: 22, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: line }}>
            {alt.map(([t, sub, on]) => (
              <Press key={t} onPress={on} accessibilityRole="button" accessibilityLabel={`${t}. ${sub}`} style={[styles.alt, { borderBottomColor: line }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: FONT.display, fontSize: 19, letterSpacing: -0.4, color: S.fg }}>{t}</Text>
                  <Small color={S.fg2} style={{ fontSize: 12 }}>{sub}</Small>
                </View>
                <Icon name="chev" size={18} color={S.fg} />
              </Press>
            ))}
          </View>
          <Small color={S.fg} style={{ marginTop: 16, fontSize: 12, lineHeight: 18 }}>
            Soothely is not a medical device and does not replace professional care. If difficult feelings last or get in the way of daily life, talk to a doctor or a qualified mental health professional. The lighthouse is always free and works without internet. Outside India, call your local emergency number.
          </Small>
        </View>
      </ScrollView>
    </View>
  );
}

export function Helplines({ navigation }) {
  const SCENES = useScenes();
  const s = useStore();
  const S = SCENES.night;
  const insets = useSafeAreaInsets();
  const line = S.dark ? 'rgba(244,239,230,0.14)' : 'rgba(18,24,38,0.1)';
  return (
    <View style={{ flex: 1, backgroundColor: S.sky0 }}>
      <Sea scene={S} base={680} amp={4} freq={1.2} speed={0.7} stars />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: PAD, paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
        <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} help={false} />
        <Poster size="d2" color={S.fg} style={{ marginTop: 14 }}>free, confidential, <B>one tap away.</B></Poster>
        {s.helplines.map((h) => <HelpNumber key={h.number} h={h} S={S} />)}
        {!s.homeState ? (
          <View style={{ marginTop: 28, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: line }}>
            <Press
              onPress={() => navigation.navigate('ChooseState')}
              accessibilityRole="button"
              accessibilityLabel="choose your state. see helplines near you too · saved only on this phone"
              style={[styles.alt, { borderBottomColor: line }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: FONT.display, fontSize: 19, letterSpacing: -0.4, color: S.fg }}>choose your state</Text>
                <Small color={S.fg2} style={{ fontSize: 12 }}>see helplines near you too · saved only on this phone</Small>
              </View>
              <Icon name="chev" size={18} color={S.fg} />
            </Press>
          </View>
        ) : (
          <View style={{ marginTop: 28, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: line, paddingTop: 18 }}>
            <Small color={S.fg2} style={styles.stateLabel}>{`in ${stateName(s.homeState)}`}</Small>
            {s.localHelplines.length ? (
              s.localHelplines.map((h) => <HelpNumber key={`${h.state}-${h.number}-${h.name}`} h={h} S={S} />)
            ) : (
              <Small color={S.fg2} style={{ marginTop: 10, fontSize: 13.5, lineHeight: 20 }}>
                No state line yet. Tele-MANAS 14416 connects you to a counsellor from your state, in your language.
              </Small>
            )}
            <TextButton
              title="change state"
              color={S.fg}
              underline
              onPress={() => navigation.navigate('ChooseState')}
              style={{ marginTop: 12, alignSelf: 'flex-start' }}
            />
          </View>
        )}
        <Small color={S.fg2} style={{ marginTop: 20, fontSize: 12.5 }}>Outside India? Call your local emergency number, or search “crisis helpline” with your country name.</Small>
      </ScrollView>
    </View>
  );
}

export function ChooseState({ navigation }) {
  const SCENES = useScenes();
  const s = useStore();
  const S = SCENES.night;
  const insets = useSafeAreaInsets();
  const line = S.dark ? 'rgba(244,239,230,0.14)' : 'rgba(18,24,38,0.1)';
  const pick = (code) => {
    Haptics.selectionAsync();
    s.setHomeState(code);
    navigation.goBack();
  };
  return (
    <View style={{ flex: 1, backgroundColor: S.sky0 }}>
      <Sea scene={S} base={680} amp={4} freq={1.2} speed={0.7} stars />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: PAD, paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
        <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} help={false} />
        <Poster size="d2" color={S.fg} style={{ marginTop: 14 }}>your <B>state</B></Poster>
        <Small color={S.fg2} style={{ marginTop: 8, fontSize: 13 }}>Used only to show local helplines. It stays on this phone.</Small>
        <View style={{ marginTop: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: line }}>
          {STATES.map((st) => {
            const on = s.homeState === st.code;
            return (
              <Press
                key={st.code}
                onPress={() => pick(st.code)}
                accessibilityRole="button"
                accessibilityLabel={st.name}
                accessibilityState={{ selected: on }}
                style={[styles.alt, { borderBottomColor: line }]}
              >
                <Text style={{ flex: 1, fontFamily: on ? FONT.displaySemi : FONT.display, fontSize: 18, letterSpacing: -0.3, color: S.fg }}>{st.name}</Text>
                {on ? <Icon name="check" size={20} color={S.dark ? COLORS.apricot : S.fg} strokeWidth={2} /> : null}
              </Press>
            );
          })}
          <Press
            onPress={() => pick(null)}
            accessibilityRole="button"
            accessibilityLabel="don’t show state lines"
            accessibilityState={{ selected: !s.homeState }}
            style={[styles.alt, { borderBottomColor: line }]}
          >
            <Text style={{ flex: 1, fontFamily: FONT.sansMedium, fontSize: 15, color: S.fg2 }}>don’t show state lines</Text>
            {!s.homeState ? <Icon name="check" size={20} color={S.dark ? COLORS.apricot : S.fg} strokeWidth={2} /> : null}
          </Press>
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------- 5-4-3-2-1 (F34) ---------- */
const HINTS = [
  'Look around slowly. Name them in your head.',
  'Your sleeve, the chair, the floor under your feet.',
  'Near sounds first, then far ones.',
  'Or two smells you like, if nothing is near.',
  'Or take one slow sip of water.',
];
export function Grounding({ navigation }) {
  const SCENES = useScenes();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const g = GROUNDING[i];
  const last = i === GROUNDING.length - 1;
  const S = SCENES.mist;
  return (
    <Scene scene={S} sea={{ base: 690, amp: 5, freq: 1.3, speed: 0.6 }}>
      <Header scene={S} left={<RoundButton scene={S} label="Close" />} middle="grounding" />
      <Text style={[styles.gnum, { color: S.fg }]} accessibilityLabel={`${g.n} ${g.sense}`}>{g.n}</Text>
      <Text style={[styles.gsense, { color: S.fg }]}>{g.sense}</Text>
      <Body color={S.fg2} style={{ marginTop: 12, maxWidth: 360 }}>{HINTS[i]}</Body>
      <View style={[styles.foot, { bottom: insets.bottom + 30 }]}>
        <Lines total={GROUNDING.length} index={i} color={S.fg} fill />
        <GoButton
          scene={S}
          label={last ? 'Finish' : 'Done, next sense'}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            if (last) navigation.replace('Complete', { practice: 'grounding' });
            else setI(i + 1);
          }}
        />
      </View>
    </Scene>
  );
}

/* ---------- Saved (now a section of tides) ---------- */
export function SavedList({ nav, scene }) {
  const SCENES = useScenes();
  const s = useStore();
  const S = scene || SCENES.mist;
  const content = useContent();
  const feelings = FEELINGS.filter((f) => s.isSaved(f.key));
  const breaths = BREATHS.filter((b) => s.isSaved(b.key));
  // Live affirmations, matched by their own id so favourites survive the admin reordering them.
  const affs = content.affirmations.filter((a) => s.isSaved(a.id)).map((a) => [a.text, a.id]);
  const reads = content.reads.filter((r) => s.isSaved(r.id));
  const empty = !feelings.length && !breaths.length && !affs.length && !reads.length;
  return (
    <View>
      {empty ? <Small color={S.fg2} style={{ fontSize: 13.5 }}>Nothing saved yet. Tap the heart or bookmark on any reset, breath, affirmation or read to keep it here.</Small> : null}
      {feelings.map((f) => (
        <Row key={f.key} scene={S} title={f.reset.toLowerCase()} sub="guided reset" onPress={() => nav.navigate('AudioJourney', { k: f.key })} right={<Icon name="chev" size={16} color={S.fg2} />} />
      ))}
      {breaths.map((b) => (
        <Row key={b.key} scene={S} title={b.name.toLowerCase()} sub={b.desc} onPress={() => nav.navigate('BreatheSession', { k: b.key })} right={<Icon name="chev" size={16} color={S.fg2} />} />
      ))}
      {reads.map((r) => (
        <Row key={r.id} scene={S} title={r.title.toLowerCase()} sub={`${r.topic} · ${r.mins} min read`} onPress={() => nav.navigate('Reader', { id: r.id })} right={<Icon name="chev" size={16} color={S.fg2} />} />
      ))}
      {affs.map(([a, id]) => (
        <Row
          key={id}
          scene={S}
          title={a.toLowerCase()}
          titleStyle={{ fontSize: 17 }}
          right={
            <Press haptic onPress={() => s.toggleSaved(id)} accessibilityRole="button" accessibilityLabel="Remove from saved" hitSlop={10}>
              <Icon name="heart" size={20} color={S.fg} fill={S.fg} />
            </Press>
          }
        />
      ))}
    </View>
  );
}
export function Saved(props) {
  return <MyJourney {...props} />;
}

/* ---------- Tides · My Journey (F37, FR-03) ---------- */
export function MyJourney({ nav, navigation, tab }) {
  const SCENES = useScenes();
  const go = nav || navigation;
  const s = useStore();
  const insets = useSafeAreaInsets();
  const tides = useTides();
  const st = tideStats(tides);
  const S = SCENES.mist;
  const line = S.dark ? 'rgba(244,239,230,0.12)' : 'rgba(18,24,38,0.09)';
  return (
    <Scene scene={S} sea={false} scroll bottomInset={tab ? NAV_H + insets.bottom : 0}>
      <Header scene={S} left={tab ? <Text style={[styles.mini, { color: S.fg }]}>tides</Text> : <RoundButton scene={S} icon="back" label="Back" />} />
      {/* First run: no resets logged yet, so say what fills this page instead of showing zeros. */}
      {st.resets === 0 ? (
        <View style={{ marginTop: 18 }}>
          <Poster size="d2" color={S.fg}>your tide starts with <B>your first reset.</B></Poster>
          <Body color={S.fg2} style={{ marginTop: 12, maxWidth: 360 }}>Each reset you finish shows up here as water, one line a day. Flatter water means you felt calmer.</Body>
          <Pill scene={S} title="soothe me now" onPress={() => go.navigate('ComfortMe')} style={{ marginTop: 20 }} />
        </View>
      ) : (
        <>
          <View style={styles.bign}>
            <Text style={[styles.bignN, { color: S.fg }]}>{st.streak}</Text>
            <Text style={[styles.bignL, { color: S.fg }]}>{`${st.streak === 1 ? 'day' : 'days'}\nin a row`}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 28, marginTop: 22 }}>
            {[[st.minutes, 'calm minutes'], [st.resets, 'resets'], [s.saved.length, 'saved']].map(([v, l]) => (
              <View key={l}>
                <Text style={{ fontFamily: FONT.displaySemi, fontSize: 26, letterSpacing: -0.8, paddingRight: 2, color: S.fg }}>{v}</Text>
                <Small color={S.fg2}>{l}</Small>
              </View>
            ))}
          </View>
        </>
      )}
      {st.resets === 0 ? null : <Small color={S.fg2} style={{ marginTop: 28, marginBottom: 6 }}>this week, as water</Small>}
      {st.resets === 0 ? null : st.week.map((d) => (
        <View key={d.label} style={[styles.wd, { borderTopColor: line }]} accessibilityLabel={`${d.label}: ${d.amp === null ? 'no reset' : d.felt || 'reset done'}`}>
          <Text style={{ width: 52, fontFamily: d.today ? FONT.sansSemi : FONT.sans, fontSize: 13, color: S.fg }}>{d.label}</Text>
          <View style={{ flex: 1 }}>
            <Squig amp={d.amp ?? 0} color={d.amp === null ? S.fg2 : S.fg} w={200} h={26} f={3} width="100%" opacity={d.amp === null ? 0.5 : 1} />
          </View>
          <Text style={{ width: 70, textAlign: 'right', fontFamily: FONT.sans, fontSize: 12, color: S.fg2 }}>{d.felt || (d.today ? 'not yet' : '')}</Text>
        </View>
      ))}
      {st.resets === 0 ? null : <Small color={S.fg2} style={{ marginTop: 12 }}>Flatter water means you felt calmer after a reset. A blank line is just a day off.</Small>}

      <Text style={[styles.h4, { color: S.fg2, marginTop: 30 }]}>saved</Text>
      <SavedList nav={go} scene={S} />
    </Scene>
  );
}

/* ---------- me · settings (F3, F8 to F14, F36 to F39) ---------- */
export function Profile({ nav, navigation, stack }) {
  const SCENES = useScenes();
  const go = nav || navigation;
  const s = useStore();
  const { c, mode: themeMode } = useTheme();
  const insets = useSafeAreaInsets();
  const [demo, setDemo] = useState(false);
  const S = SCENES.mist;
  const name = (s.displayName || '').trim();
  const voiceLabel = s.voice === 'female' ? 'Her' : s.voice === 'male' ? 'His' : 'No preference';
  const styleLabel = s.mode === 'audio' ? 'Listen' : 'Steps';
  const themeLabel = themeMode === 'light' ? 'Light' : themeMode === 'dark' ? 'Dark' : 'System';
  return (
    <Scene scene={S} sea={false} scroll bottomInset={stack ? 0 : NAV_H + insets.bottom}>
      <Header scene={S} left={stack ? <RoundButton scene={S} icon="back" label="Back" /> : <Text style={[styles.mini, { color: S.fg }]}>me</Text>} />

      <Press
        onPress={() => go.navigate('MyDetails')}
        scaleTo={0.99}
        accessibilityRole="button"
        accessibilityLabel={`${name || 'Friend'}, ${s.isMember ? s.account.email : 'guest, not signed in'}. Edit profile`}
        style={[styles.profileCard, { backgroundColor: c.group }]}
      >
        <View style={[styles.profileAvatar, { backgroundColor: S.dark ? 'rgba(255,255,255,0.08)' : '#E6EDF5' }]}>
          <Sooth size={56} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.profileName, { color: S.fg }]} numberOfLines={1}>{name || 'Friend'}</Text>
          <Text style={[styles.profileSub, { color: S.fg2 }]} numberOfLines={1}>
            {s.isMember ? s.account.email : 'Guest, not signed in'}
          </Text>
          <Text style={[styles.profileEdit, { color: S.dark ? COLORS.apricot : '#B4602E' }]}>Edit profile</Text>
        </View>
      </Press>

      <Group title="Account">
        {s.isMember ? (
          <>
            {!s.account.emailVerified ? <ListRow icon="shield" title="Verify your email" onPress={() => go.navigate('VerifyEmail', { email: s.account.email, later: true })} /> : null}
            <ListRow icon="person" title="Account and sign out" onPress={() => go.navigate('Account')} last={!FEATURES.plus} />
          </>
        ) : (
          <>
            <ListRow icon="person" title="Save my progress" onPress={() => go.navigate('SignIn')} />
            <ListRow icon="arrow" title="Log in" onPress={() => go.navigate('LogIn')} last={!FEATURES.plus} />
          </>
        )}
        {FEATURES.plus ? <ListRow icon="waves" title="Soothely Plus" value="Try" onPress={() => go.navigate('Plus')} last /> : null}
      </Group>

      <Group title="Your resets">
        <ListRow icon="mic" title="Voice" value={voiceLabel} onPress={() => go.navigate('SettingChoice', { kind: 'voice' })} />
        <ListRow icon="playc" title="Reset style" value={styleLabel} onPress={() => go.navigate('SettingChoice', { kind: 'style' })} />
        <ListRow icon="music" title="Sea sounds" right={<Toggle dark={S.dark} value={s.music} onChange={s.setMusic} label="Sea sounds" />} last />
      </Group>

      <Group title="General">
        <ListRow icon="bell" title="Reminders" value={s.reminders ? `${s.reminderTimes.length} a day` : 'Off'} onPress={() => go.navigate('Reminders')} />
        <ListRow icon="contrast" title="Theme" value={themeLabel} onPress={() => go.navigate('SettingChoice', { kind: 'theme' })} last />
      </Group>

      <Group title="Privacy">
        <ListRow icon="shield" title="Privacy choices" onPress={() => go.navigate('PrivacyChoices')} />
        <ListRow icon="download" title="Your data" onPress={() => go.navigate('YourData')} last />
      </Group>

      <Group title="Support">
        <ListRow icon="phone" title="Get help now" danger onPress={() => go.navigate('Support')} />
        <ListRow icon="help" title="Help and about" onPress={() => go.navigate('About')} last />
      </Group>

      {isStaticDemo() ? (
        <View style={{ marginTop: 4 }}>
          <TextButton title={demo ? 'Hide demo tools' : 'Show demo tools'} color={S.fg2} size={13} underline onPress={() => setDemo(!demo)} />
          {demo ? <DemoTools navigation={go} /> : null}
        </View>
      ) : null}
      <Small color={S.fg2} style={{ marginTop: 18, textAlign: 'center' }}>For adults 18 and over. Not a medical device. Version 1.0</Small>
    </Scene>
  );
}

const SETTING_CHOICES = {
  voice: {
    title: 'Voice',
    hint: 'Choose the voice used for guided resets.',
    options: [
      ['female', 'Her voice'],
      ['male', 'His voice'],
      ['any', 'No preference'],
    ],
  },
  style: {
    title: 'Reset style',
    hint: 'Choose how guided resets open by default.',
    options: [
      ['audio', 'Listen'],
      ['steps', 'Steps'],
    ],
  },
  theme: {
    title: 'Theme',
    hint: 'Changes how Soothely looks.',
    options: [
      ['light', 'Light'],
      ['dark', 'Dark'],
      ['system', 'System', 'Follows your phone'],
    ],
  },
};

export function SettingChoice({ route }) {
  const SCENES = useScenes();
  const s = useStore();
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const S = SCENES.mist;
  const kind = route?.params?.kind || 'voice';
  const cfg = SETTING_CHOICES[kind] || SETTING_CHOICES.voice;
  const current = kind === 'theme' ? themeMode : kind === 'style' ? s.mode : s.voice;
  const setValue = kind === 'theme' ? setThemeMode : kind === 'style' ? s.setMode : s.setVoice;

  return (
    <Scene scene={S} sea={false} scroll>
      <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} middle={cfg.title.toLowerCase()} />
      <View style={{ marginTop: 20 }}>
        <Group>
          {cfg.options.map(([key, label, sub], idx) => {
            const on = current === key;
            return (
              <ListRow
                key={key}
                title={label}
                sub={sub}
                last={idx === cfg.options.length - 1}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                right={on ? <Icon name="check" size={20} color={S.dark ? COLORS.apricot : S.fg} /> : <View style={{ width: 20 }} />}
                onPress={() => {
                  Haptics.selectionAsync();
                  setValue(key);
                }}
              />
            );
          })}
        </Group>
        <Small color={S.fg2} style={{ marginTop: -14, marginLeft: 4 }}>{cfg.hint}</Small>
      </View>
    </Scene>
  );
}

export function Settings({ navigation }) {
  return <Profile navigation={navigation} stack />;
}

const TONES = [
  ['gentle', 'gentle and supportive', 'Calm, warm and reassuring'],
  ['direct', 'direct and practical', 'Straightforward and action-focused'],
  ['balance', 'a bit of both', 'A mix of comfort and clear steps'],
];

export function MyDetails({ navigation }) {
  const SCENES = useScenes();
  const s = useStore();
  const { GENDERS, GOALS, HELPS } = useOptions();
  const [name, setName] = useState(s.name);
  const [gender, setGender] = useState(s.gender);
  const [goal, setGoal] = useState(s.goal);
  const [helps, setHelps] = useState(s.helps);
  const [tone, setTone] = useState(s.tone);
  const [voice, setVoice] = useState(s.voice);
  const S = SCENES.mist;
  const save = () => {
    s.setName(name); s.setGender(gender); s.setGoal(goal); s.setHelps(helps); s.setTone(tone); s.setVoice(voice);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    navigation.goBack();
  };
  return (
    <Scene scene={S} sea={false} scroll contentStyle={{ paddingBottom: 130 }} footer={<Pill scene={S} title="Save changes" onPress={save} />}>
      <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} />
      <Poster size="d2" color={S.fg} style={{ marginTop: 16 }}>my <B>details.</B></Poster>
      <Text style={[styles.h4, { color: S.fg2 }]}>what should we call you?</Text>
      <TextInput value={name} onChangeText={setName} placeholder="your name" placeholderTextColor={S.fg2} selectionColor={COLORS.ember} accessibilityLabel="Your name" style={[styles.input, { color: S.fg, borderBottomColor: S.dark ? 'rgba(244,239,230,0.25)' : 'rgba(18,24,38,0.2)' }]} />
      <Text style={[styles.h4, { color: S.fg2 }]}>how do you identify?</Text>
      <PickList scene={S} size={22} options={GENDERS.map(([k, , t]) => [k, t.toLowerCase()])} value={gender} onChange={setGender} />
      <Text style={[styles.h4, { color: S.fg2 }]}>what brings you here?</Text>
      <PickList scene={S} size={22} options={GOALS.map(([k, , g]) => [k, g.toLowerCase()])} value={goal} onChange={setGoal} />
      <Text style={[styles.h4, { color: S.fg2 }]}>what usually helps?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        {HELPS.map(([k, , t]) => {
          const on = helps.includes(k);
          return (
            <Press key={k} onPress={() => setHelps((h) => (on ? h.filter((x) => x !== k) : [...h, k]))} accessibilityRole="checkbox" accessibilityState={{ checked: on }} hitSlop={8} style={{ minHeight: 36, justifyContent: 'center' }}>
              <Text style={{ fontFamily: FONT.sansMedium, fontSize: 15, color: on ? S.fg : S.fg2, borderBottomWidth: 1, borderBottomColor: on ? S.fg : 'transparent', paddingBottom: 2 }}>{t.toLowerCase()}</Text>
            </Press>
          );
        })}
      </View>
      <Text style={[styles.h4, { color: S.fg2 }]}>how should we guide you?</Text>
      <PickList scene={S} size={22} sub options={TONES} value={tone} onChange={setTone} />
      <Text style={[styles.h4, { color: S.fg2 }]}>voice for guided resets</Text>
      <Choices scene={S} size={15} options={[['female', 'her voice'], ['male', 'his voice'], ['any', 'no preference']]} value={voice} onChange={setVoice} />
    </Scene>
  );
}

// Support address from the build settings (EXPO_PUBLIC_SUPPORT_EMAIL). The client supplies it;
// until then "contact us" says so instead of opening an empty email.
const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL || '';
const appVersion = () => {
  const v = Constants.expoConfig?.version ?? '1.0.0';
  const build = Application.nativeBuildVersion;
  return build ? `Version ${v} (build ${build})` : `Version ${v}`;
};

export function About({ navigation }) {
  const SCENES = useScenes();
  const S = SCENES.mist;
  const [note, setNote] = useState(null);
  const contact = () => {
    if (!SUPPORT_EMAIL) return setNote('Our support email is being set up. For urgent help, the lighthouse is always one tap away.');
    return Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Soothely (${appVersion()})`)}`).catch(() => setNote(`Write to us at ${SUPPORT_EMAIL}`));
  };
  // The store page (screens/Status.js STORE_URL). Before the listing is live it shows "not found".
  const rate = () => Linking.openURL(STORE_URL).catch(() => setNote('Couldn’t open the app store on this phone.'));
  return (
    <Scene scene={S} sea={{ base: 720, amp: 3, freq: 1.3, speed: 0.6 }} scroll>
      <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} />
      <Poster size="d2" color={S.fg} style={{ marginTop: 16 }}>need a hand? <B>you’re not alone.</B></Poster>
      <Pill scene={S} title="Go to the lighthouse" onPress={() => navigation.navigate('Support')} style={{ marginTop: 18 }} />
      <View style={{ marginTop: 20 }}>
        <Group>
          <ListRow title="Help and FAQs" onPress={() => navigation.navigate('Help')} />
          <ListRow title="Contact us" sub={SUPPORT_EMAIL || 'Email address coming soon'} onPress={contact} />
          <ListRow title="Rate Soothely" sub={Platform.OS === 'ios' ? 'Opens the App Store' : 'Opens Google Play'} onPress={rate} />
          <ListRow title="Open-source licences" onPress={() => navigation.navigate('Licenses')} />
          <ListRow title="About Soothely" sub={appVersion()} last />
        </Group>
      </View>
      {note ? <Small color={S.fg} style={{ marginTop: 12, fontSize: 13 }} accessibilityLiveRegion="polite">{note}</Small> : null}
    </Scene>
  );
}

/* ---------- Help and FAQs ---------- */
// Answers come from how the app works today. Add the client's own questions here as they arrive.
const FAQS = [
  ['Is Soothely free?', 'Yes. Every reset, read and walk is free, with or without an account, and the lighthouse always will be.'],
  ['Do I need an account?', 'No. You can use Soothely without signing in. “Save my progress” in me creates an account so your resets and saved items move with you to a new phone.'],
  ['Is Soothely therapy?', 'No. Soothely is a self-help app for adults: short resets, breathing and grounding. If difficult feelings last or get in the way of daily life, talk to a doctor or a qualified mental health professional. If you feel unsafe, call Tele-MANAS on 14416 (free, any time) or 112 in an emergency.'],
  ['Who can see my data?', 'You choose. Privacy choices in me controls usage stats, research and emails, all off until you turn them on. Your data, in me, lets you download or delete everything.'],
  ['How do I change reminders, the voice or the theme?', 'All of these are in the me tab: Reminders, Voice and Theme. Changes apply straight away.'],
];

export function Help() {
  const SCENES = useScenes();
  const S = SCENES.mist;
  const [open, setOpen] = useState(null);
  const line = S.dark ? 'rgba(244,239,230,0.14)' : 'rgba(18,24,38,0.09)';
  return (
    <Scene scene={S} sea={false} scroll>
      <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} />
      <Poster size="d2" color={S.fg} style={{ marginTop: 16 }}>help and <B>questions.</B></Poster>
      <View style={{ marginTop: 18 }}>
        {FAQS.map(([q, a], i) => {
          const on = open === i;
          return (
            <View key={q} style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: line }}>
              <Press onPress={() => setOpen(on ? null : i)} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={q} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 12, gap: 12 }}>
                <Text style={{ flex: 1, fontFamily: FONT.display, fontSize: 18, letterSpacing: -0.3, color: S.fg }}>{q}</Text>
                <View style={{ transform: [{ rotate: on ? '90deg' : '0deg' }] }}><Icon name="chev" size={16} color={S.fg2} /></View>
              </Press>
              {on ? <Body color={S.fg2} style={{ paddingBottom: 14 }}>{a}</Body> : null}
            </View>
          );
        })}
      </View>
    </Scene>
  );
}

/* ---------- Open-source licences ---------- */
// From src/licenses.json (npm run licenses). Fonts: Funnel Display and Funnel Sans, SIL Open Font License 1.1.
export function Licenses() {
  const SCENES = useScenes();
  const S = SCENES.mist;
  return (
    <Scene scene={S} sea={false} scroll>
      <Header scene={S} left={<RoundButton scene={S} icon="back" label="Back" />} />
      <Poster size="d2" color={S.fg} style={{ marginTop: 16 }}>built with <B>open source.</B></Poster>
      <Small color={S.fg2} style={{ marginTop: 8 }}>Soothely uses these packages. Thank you to everyone who makes them. Tap one to read its licence.</Small>
      <View style={{ marginTop: 14 }}>
        {LICENSES.map((l) => (
          <Row key={l.name} scene={S} title={l.name} titleStyle={{ fontSize: 15 }} sub={`${l.version} · ${l.license}`} onPress={() => Linking.openURL(l.url)} />
        ))}
        <Row scene={S} title="Funnel Display, Funnel Sans" titleStyle={{ fontSize: 15 }} sub="Fonts · SIL Open Font License 1.1" divider={false} />
      </View>
    </Scene>
  );
}

/* ---------- Soothely Plus (F50, BR-09) ---------- */
// Decision (user, 2 Dec 2026): build the screen, look only. No payments are wired; the
// buttons explain that. The lighthouse, guest mode and the first reset stay free.
export function Plus() {
  const SCENES = useScenes();
  const insets = useSafeAreaInsets();
  const [plan, setPlan] = useState('y');
  const [note, setNote] = useState(null);
  const S = SCENES.deep;
  const line = S.dark ? 'rgba(244,239,230,0.16)' : 'rgba(18,24,38,0.12)';
  const plans = [
    ['y', 'yearly', '7 days free · save 58%', '₹1,499'],
    ['m', 'monthly', 'cancel any time', '₹299'],
  ];
  return (
    <View style={{ flex: 1, backgroundColor: S.sky0 }}>
      <Sea scene={S} base={250} amp={7} freq={1.4} speed={0.8} turtle tx={250} front={0.96} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: PAD, paddingBottom: insets.bottom + 30 }}>
        <Header
          scene={S}
          left={<RoundButton scene={S} label="Close" />}
          right={<TextButton title="restore" color={S.fg} onPress={() => setNote('Restore checks your Google Play or App Store account. Purchases are not set up yet.')} label="Restore purchases" />}
        />
        <Poster color={S.fg} style={{ marginTop: 150 }}>go <B>deeper.</B></Poster>
        <Body color={S.fg2} style={{ marginTop: 10 }}>Soothely Plus</Body>
        <View style={{ marginTop: 18, gap: 6 }}>
          {['All 10 resets, in both voices', 'The full reads library, with bookmarks', 'Mindful walks with step goals'].map((b) => (
            <View key={b} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 10, height: 2, borderRadius: 1, backgroundColor: COLORS.apricot }} />
              <Text style={{ fontFamily: FONT.sans, fontSize: 14, color: S.fg }}>{b}</Text>
            </View>
          ))}
        </View>
        {/* Prices are placeholders until purchases exist: say so where the prices are, not in fine print. */}
        <Small color={S.fg} style={{ marginTop: 22, fontFamily: FONT.sansSemi, fontSize: 13 }}>Sample prices. Plus isn’t on sale yet.</Small>
        <View style={{ marginTop: 10 }} accessibilityRole="radiogroup">
          {plans.map(([k, t, sub, pr]) => {
            const on = plan === k;
            return (
              <Press key={k} onPress={() => setPlan(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${t}, ${pr}, ${sub}`} style={[styles.plan, { borderTopColor: line }]}>
                <View>
                  <Text style={{ fontFamily: on ? FONT.displaySemi : FONT.light, fontSize: 30, letterSpacing: -0.9, color: on ? S.fg : S.fg2 }}>{t}</Text>
                  <Small color={on ? S.fg : S.fg2} style={{ marginTop: 5 }}>{sub}</Small>
                </View>
                <Text style={{ fontFamily: on ? FONT.displaySemi : FONT.light, fontSize: 30, color: on ? (S.dark ? COLORS.apricot : COLORS.ember) : S.fg2 }}>{pr}</Text>
              </Press>
            );
          })}
        </View>
        <Pill
          scene={S}
          bg={COLORS.apricot}
          fg={COLORS.night}
          title={`continue with ${plan === 'y' ? 'yearly' : 'monthly'}`}
          onPress={() => setNote('You sign in first, then the Google Play or App Store sheet opens. Purchases are not set up yet.')}
          style={{ marginTop: 18, height: 56, borderRadius: 28 }}
        />
        {note ? <Small color={S.fg} style={{ marginTop: 10, fontSize: 13 }} accessibilityLiveRegion="polite">{note}</Small> : null}
        <Small color={S.fg2} style={{ marginTop: 10, fontSize: 11, lineHeight: 16 }}>
          {plan === 'y' ? 'Free for 7 days, then ₹1,499 a year.' : '₹299 a month.'} Renews automatically until you cancel in Google Play or the App Store, at least 24 hours before renewal. You’ll sign in first. Always free: the lighthouse, guest mode and your first reset.
        </Small>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, marginTop: 18, marginBottom: 24 },
  profileAvatar: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  profileName: { fontFamily: FONT.displaySemi, fontSize: 22, letterSpacing: -0.5 },
  profileSub: { fontFamily: FONT.sans, fontSize: 14, marginTop: 2 },
  profileEdit: { fontFamily: FONT.sansSemi, fontSize: 14, marginTop: 6 },
  lhWrap: { height: 240 },
  beam: { position: 'absolute', right: 56, top: -5, width: 420, height: 120 },
  num: { fontFamily: FONT.bold, fontSize: 54, lineHeight: 58, letterSpacing: -2.6, paddingRight: 8, color: COLORS.moon },
  callPill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 13, borderRadius: 16, backgroundColor: COLORS.beacon },
  alt: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 56 },
  stateLabel: { fontFamily: FONT.sansSemi, fontSize: 13 },
  gnum: { fontFamily: FONT.light, fontSize: 260, lineHeight: 250, letterSpacing: -8, paddingRight: 16, color: COLORS.night, marginTop: 30 },
  gsense: { fontFamily: FONT.light, fontSize: 32, lineHeight: 41, letterSpacing: -1.1, color: COLORS.night, marginTop: 10 },
  foot: { position: 'absolute', left: PAD, right: PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mini: { fontFamily: FONT.bold, fontSize: 19, letterSpacing: -0.6, color: COLORS.night },
  bign: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 22 },
  bignN: { fontFamily: FONT.bold, fontSize: 120, lineHeight: 118, letterSpacing: -6, paddingRight: 10, color: COLORS.night },
  bignL: { fontFamily: FONT.light, fontSize: 22, lineHeight: 28, letterSpacing: -0.4, color: COLORS.night, paddingBottom: 6 },
  wd: { flexDirection: 'row', alignItems: 'center', height: 40, borderTopWidth: StyleSheet.hairlineWidth },
  h4: { fontFamily: FONT.sansMedium, fontSize: 13, color: COLORS.slate, marginTop: 22, marginBottom: 6 },
  input: { fontFamily: FONT.light, fontSize: 28, lineHeight: 36, letterSpacing: -0.8, color: COLORS.night, paddingVertical: 8, paddingHorizontal: 0, borderBottomWidth: 1, borderBottomColor: 'rgba(18,24,38,0.2)' },
  plan: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingVertical: 16, borderTopWidth: StyleSheet.hairlineWidth },
});
