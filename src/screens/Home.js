import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Press from '../components/Press';
import { useReducedMotion } from '../components/motion';
import Sea, { Squig } from '../components/Sea';
import { GoButton, HelpPill, Lockup, NAV_H, PAD } from '../components/v11';
import { useStore } from '../store';
import { COLORS, FONT, useScenes } from '../theme';
import { useContent } from '../live';
import { FEATURES } from '../features';
import { tideStats, useTides } from '../tides';
import { startIndex, thoughtPool, todaysFeeling } from '../thoughts';

// The sky and greeting follow the time of day.
function dayPart(h = new Date().getHours()) {
  if (h >= 5 && h < 12) return { hello: 'morning', scene: 'dawn', routine: 'Morning' };
  if (h >= 12 && h < 17) return { hello: 'afternoon', scene: 'dawn', routine: 'Morning' };
  if (h >= 17 && h < 21) return { hello: 'evening', scene: 'dusk', routine: 'Evening' };
  return { hello: 'evening', scene: 'night', routine: 'Evening' };
}
export const homeSceneKey = () => dayPart().scene;

const localDayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
const THOUGHT_MS = 10000;

const ROUTINES = {
  Morning: ['Morning', 'morning glow', '5 affirmations', 3],
  Evening: ['Evening', 'evening unwind', '5 prompts', 6],
};

// F15 to F18. Greeting, Soothe on the sea, the one big "soothe me" button, then scroll down
// into deeper water for today's thought, your tides and the little tide pools (practices).
export default function Home({ nav, focused: tabFocused = true }) {
  const SCENES = useScenes();
  const s = useStore();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const screenFocused = useIsFocused();
  const isFocused = screenFocused && tabFocused;
  const reducedMotion = useReducedMotion();
  const [screenReader, setScreenReader] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState !== 'background');
  const [paused, setPaused] = useState(false);
  const [minH, setMinH] = useState(0);
  const tides = useTides();
  const stats = tideStats(tides);
  // Live thoughts of the day (admin-managed); the bundled ones are the offline fallback.
  const { thoughts } = useContent();
  const feeling = useMemo(() => todaysFeeling(tides), [tides]);
  const pool = useMemo(() => thoughtPool(thoughts, feeling), [thoughts, feeling]);
  const poolKey = `${feeling || ''}:${pool.map((x) => x.id).join(',')}`;
  const [t, setT] = useState(() => startIndex(pool, feeling, localDayNumber()));
  const fade = useState(() => new Animated.Value(1))[0];
  const mountedRef = useRef(true);
  const prevPoolKeyRef = useRef(poolKey);
  const part = dayPart();
  const S = SCENES[part.scene];
  const deep = S.sea[2];
  const ink = S.fg;
  const ink2 = S.fg2;
  const line = S.dark ? 'rgba(244,239,230,0.12)' : 'rgba(18,24,38,0.1)';
  // Keep the hero compact on tall phones so there isn't a huge empty sky gap between the
  // greeting and Soothe; the header sits in its own safe-area bar above the ScrollView.
  const topH = Math.round(Math.min(500, Math.max(400, height * 0.54)));
  const name = (s.displayName || '').trim().toLowerCase();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      fade.stopAnimation();
    };
  }, [fade]);

  useEffect(() => {
    if (Platform.OS === 'web') return undefined; // the browser preview always reports a screen reader
    let live = true;
    AccessibilityInfo.isScreenReaderEnabled?.().then((v) => live && setScreenReader(!!v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('screenReaderChanged', (v) => setScreenReader(!!v));
    return () => {
      live = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setAppActive(state === 'active'));
    return () => sub?.remove?.();
  }, []);

  useEffect(() => {
    if (prevPoolKeyRef.current !== poolKey) {
      prevPoolKeyRef.current = poolKey;
      setT(startIndex(pool, feeling, localDayNumber()));
    }
  }, [poolKey, pool, feeling]);

  const nextThought = useCallback(() => {
    if (pool.length <= 1) return;
    fade.stopAnimation();
    Animated.timing(fade, { toValue: 0, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
      if (!finished || !mountedRef.current) return;
      setT((x) => (x + 1) % pool.length);
      Animated.timing(fade, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    });
  }, [fade, pool.length]);

  const autoOff = reducedMotion || screenReader;
  const canAuto = !autoOff && !paused && isFocused && appActive && pool.length > 1;

  useEffect(() => {
    if (!canAuto) return undefined;
    const timer = setTimeout(nextThought, THOUGHT_MS);
    return () => clearTimeout(timer);
  }, [canAuto, nextThought, t]);
  const featured = ROUTINES[part.routine];
  const other = ROUTINES[part.routine === 'Morning' ? 'Evening' : 'Morning'];
  const pools = [
    featured,
    ['Breathe', 'breathe', '4 patterns', 1, () => nav.setTab('breathe')],
    other,
    ['TinyResets', 'tiny resets', '6 activities', 10],
    ['ReadList', 'reads', 'short and calm', 4],
    ['Walk', 'mindful walk', '5–20 min', 8],
    ...(FEATURES.sooth ? [['Chat', 'talk to soothe', 'no judgement', 2]] : []),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: deep }}>
      <StatusBar style={S.dark ? 'light' : 'dark'} />
      {/* Pinned safe-area header using the top sky stop so it blends seamlessly unscrolled
          and prevents Soothe and the sea from sliding under the status bar when scrolled. */}
      <View style={{ paddingTop: insets.top + 8, paddingBottom: 8, paddingHorizontal: PAD, backgroundColor: S.sky[0] }}>
        <View style={styles.hd}>
          <Lockup scene={S} />
          <HelpPill scene={S} />
        </View>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: NAV_H + insets.bottom + 40 }}>
        <View style={{ height: topH, overflow: 'hidden' }}>
          {/* Wave sits around 62% down the hero block so Soothe rides comfortably below the
              greeting and the entire "soothe me" row rests on solid front water. */}
          <Sea scene={S} base={Math.round(780 * 0.62)} amp={9} freq={1.5} speed={1.1} turtle tx={262} front={1} stars={part.scene === 'night'} />
          <View style={{ paddingTop: 18, paddingHorizontal: PAD }}>
            <Text style={[styles.hello, { color: S.fg }]} accessibilityRole="header">
              {`${part.hello}, `}
              {name ? <Text style={{ fontFamily: FONT.bold }}>{`${name}.`}</Text> : null}
              {'\n'}
              <Text style={{ color: S.fg2 }}>how’s the water?</Text>
            </Text>
          </View>
          <View style={styles.soothe}>
            <GoButton scene={S} size={72} bg={COLORS.apricot} fg={COLORS.night} icon="play" label="Soothe me now, a 10-minute reset" onPress={() => nav.navigate('ComfortMe')} />
            <View>
              <Text style={{ fontFamily: FONT.sansSemi, fontSize: 17, color: S.dark ? COLORS.moon : COLORS.night }}>soothe me</Text>
              <Text style={{ fontFamily: FONT.sans, fontSize: 13, color: S.dark ? '#EDEFF2' : S.fg }}>a 10-minute reset</Text>
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: PAD, paddingTop: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[styles.lbl, { color: ink2 }]}>today’s thought · </Text>
            <Press onPress={nextThought} accessibilityRole="button" accessibilityLabel="Show another thought" hitSlop={12}>
              <Text style={[styles.lbl, { color: ink, textDecorationLine: 'underline' }]}>another one</Text>
            </Press>
            {!autoOff ? (
              <>
                <Text style={[styles.lbl, { color: ink2 }]}> · </Text>
                <Press
                  onPress={() => setPaused((p) => !p)}
                  accessibilityRole="button"
                  accessibilityLabel={paused ? 'Play thought rotation' : 'Pause thought rotation'}
                  hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}
                >
                  <Text style={[styles.lbl, { color: ink, textDecorationLine: 'underline' }]}>{paused ? 'play' : 'pause'}</Text>
                </Press>
              </>
            ) : null}
          </View>
          <Text style={styles.quoteMark}>“</Text>
          <View style={{ minHeight: minH }}>
            <Animated.Text
              style={[styles.q, { color: ink, opacity: fade }]}
              onLayout={(e) => {
                const h = e.nativeEvent.layout.height;
                setMinH((prev) => (h > prev ? h : prev));
              }}
            >
              {pool.length ? pool[t % pool.length].text : ''}
            </Animated.Text>
          </View>

          {stats.streak > 0 ? (
            <Press onPress={() => nav.setTab('tides')} accessibilityRole="button" accessibilityLabel={`${stats.streak} ${stats.streak === 1 ? 'day' : 'days'} in a row. See your tides`} style={styles.streak}>
              <Text style={styles.streakN}>{stats.streak}</Text>
              <Text style={{ fontFamily: FONT.light, fontSize: 20, lineHeight: 23, color: ink }}>{`${stats.streak === 1 ? 'day' : 'days'} in a row.\nsee your tides ›`}</Text>
            </Press>
          ) : null}

          <Text style={[styles.lbl, { color: ink2, marginTop: 30, marginBottom: 8 }]}>little tide pools</Text>
          {pools.map(([route, n, meta, a, onPress]) => (
            <Press
              key={n}
              onPress={onPress || (() => nav.navigate(route))}
              accessibilityRole="button"
              accessibilityLabel={`${n}, ${meta}`}
              style={[styles.pool, { borderTopColor: line }]}
            >
              <Squig amp={a} color={COLORS.apricot} w={34} h={20} f={1.5} />
              <Text style={{ flex: 1, fontFamily: FONT.display, fontSize: 24, letterSpacing: -0.6, color: ink }}>{n}</Text>
              <Text style={{ fontFamily: FONT.sans, fontSize: 12.5, color: ink2 }}>{meta}</Text>
            </Press>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hd: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  hello: { fontFamily: FONT.light, fontSize: 46, lineHeight: 58, letterSpacing: -2, paddingBottom: 2 },
  soothe: { position: 'absolute', left: PAD, bottom: 24, flexDirection: 'row', alignItems: 'center', gap: 14 },
  lbl: { fontFamily: FONT.sansMedium, fontSize: 13 },
  quoteMark: { fontFamily: FONT.bold, fontSize: 44, lineHeight: 34, color: COLORS.apricot, marginTop: 14 },
  q: { fontFamily: FONT.light, fontSize: 25, lineHeight: 32, letterSpacing: -0.6 },
  streak: { marginTop: 26, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  streakN: { fontFamily: FONT.bold, fontSize: 64, lineHeight: 66, letterSpacing: -3.2, paddingRight: 6, color: COLORS.apricot },
  pool: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 56 },
});
