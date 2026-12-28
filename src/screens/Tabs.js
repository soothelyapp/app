import { useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { BottomNav } from '../components/v11';
import Home, { homeSceneKey } from './Home';
import { Breathe } from './Practices';
import { MyJourney, Profile } from './Account';
import { useScenes } from '../theme';

// v1.1 bottom nav: four text tabs, now · breathe · tides · me. No icons, no bar background;
// a soft fade into the screen's own water keeps the labels readable.
// Decision (user, 2 Dec 2026): now = Home, breathe = Breathe, tides = My Journey (with Saved
// inside it), me = profile and settings. Read, Walk and Tiny resets stay on Home.
const TABS = [
  ['home', 'now'],
  ['breathe', 'breathe'],
  ['tides', 'tides'],
  ['me', 'me'],
];

export default function Tabs({ navigation, route }) {
  // Two slots so the old tab stays on screen while the new one fades in over it:
  // a true crossfade, with no blank frame and no remount of the tab you're leaving.
  const [slots, setSlots] = useState([route?.params?.tab || 'home', null]);
  const [active, setActive] = useState(0);
  const fades = useState(() => [new Animated.Value(1), new Animated.Value(0)])[0];
  const busy = useRef(false);
  const tab = slots[active];
  const change = (t) => {
    if (t === tab || busy.current) return;
    busy.current = true;
    Haptics.selectionAsync();
    const next = 1 - active;
    setSlots((sl) => { const n = [...sl]; n[next] = t; return n; });
    setActive(next);
    fades[next].setValue(0);
    Animated.timing(fades[next], { toValue: 1, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(() => {
      setSlots((sl) => { const n = [...sl]; n[1 - next] = null; return n; });
      busy.current = false;
    });
  };
  const nav = { navigate: (...a) => navigation.navigate(...a), setTab: change };
  const SCENES = useScenes();
  const scene = tab === 'home' ? SCENES[homeSceneKey()] : tab === 'breathe' ? SCENES.night : SCENES.mist;
  const bottom = scene.dark ? scene.sea[2] : scene.sky0;
  const render = (t) => (t === 'home' ? <Home nav={nav} focused={tab === 'home'} /> : t === 'breathe' ? <Breathe nav={nav} tab /> : t === 'tides' ? <MyJourney nav={nav} tab /> : <Profile nav={nav} />);

  return (
    <View style={{ flex: 1, backgroundColor: scene.sky0 }}>
      {/* Layering by draw order only (no zIndex): Android mis-orders views whose zIndex
          changes at runtime, which hid the bottom bar. Old tab, new tab, fade, then the bar. */}
      {[1 - active, active].map((i) =>
        slots[i] ? (
          <Animated.View
            key={`slot-${i}`}
            pointerEvents={i === active ? 'auto' : 'none'}
            style={[StyleSheet.absoluteFill, { opacity: fades[i] }]}
          >
            {render(slots[i])}
          </Animated.View>
        ) : null,
      )}
      <LinearGradient pointerEvents="none" colors={[`${bottom}00`, bottom, bottom]} locations={[0, 0.4, 1]} style={styles.fade} />
      <BottomNav scene={scene} tabs={TABS} value={tab} onChange={change} />
    </View>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 96 },
});
