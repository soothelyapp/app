import { useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { BottomNav } from '../components/v11';
import Home, { homeScene } from './Home';
import { Breathe } from './Practices';
import { MyJourney, Profile } from './Account';
import { SCENES } from '../theme';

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
  const [tab, setTab] = useState(route?.params?.tab || 'home');
  const fade = useState(() => new Animated.Value(1))[0];
  const change = (t) => {
    if (t === tab) return;
    Haptics.selectionAsync();
    fade.setValue(0);
    setTab(t);
    Animated.timing(fade, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  };
  const nav = { navigate: (...a) => navigation.navigate(...a), setTab: change };
  const scene = tab === 'home' ? homeScene() : tab === 'breathe' ? SCENES.night : SCENES.mist;
  const bottom = scene.dark ? scene.sea[2] : scene.sky0;

  return (
    <View style={{ flex: 1, backgroundColor: scene.sky0 }}>
      <Animated.View style={{ flex: 1, opacity: fade }}>
        {tab === 'home' ? <Home nav={nav} /> : tab === 'breathe' ? <Breathe nav={nav} tab /> : tab === 'tides' ? <MyJourney nav={nav} tab /> : <Profile nav={nav} />}
      </Animated.View>
      <LinearGradient pointerEvents="none" colors={[`${bottom}00`, bottom, bottom]} locations={[0, 0.4, 1]} style={styles.fade} />
      <BottomNav scene={scene} tabs={TABS} value={tab} onChange={change} />
    </View>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 96 },
});
