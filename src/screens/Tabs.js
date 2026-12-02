import { useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Page } from '../components/ui';
import Home from './Home';
import { Profile, Saved } from './Account';
import { type, useTheme } from '../theme';

const TABS = [
  ['home', 'Home', 'home'],
  ['saved', 'Saved', 'bookmark'],
  ['profile', 'Profile', 'person'],
];
const BAR = 54; // compact, close to the Android and iOS system bar heights

// Docked tab bar: flat surface with a hairline top edge, so it reads as part of the
// device chrome. Active state = filled glyph + accent + a short indicator line.
export default function Tabs({ navigation }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('home');
  const fade = useRef(new Animated.Value(1)).current;
  const bottom = Math.max(insets.bottom, 6);

  const change = (t) => {
    if (t === tab) return;
    Haptics.selectionAsync();
    fade.setValue(0);
    setTab(t);
    Animated.timing(fade, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  };
  const nav = { navigate: (...a) => navigation.navigate(...a), setTab: change };

  return (
    <View style={{ flex: 1 }}>
      <Page contentStyle={{ paddingBottom: BAR + bottom + 24 }}>
        <Animated.View style={{ opacity: fade }}>
          {tab === 'home' ? <Home nav={nav} /> : tab === 'saved' ? <Saved nav={nav} /> : <Profile nav={nav} />}
        </Animated.View>
      </Page>

      <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: bottom, backgroundColor: c.card, borderTopColor: c.line }]}>
        {TABS.map(([k, label, icon]) => {
          const on = tab === k;
          return (
            <Pressable
              key={k}
              onPress={() => change(k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={label}
              android_ripple={{ color: c.accentSoft, borderless: true, radius: 36 }}
              style={styles.item}
            >
              <View style={[styles.indicator, { backgroundColor: on ? c.accent : 'transparent' }]} />
              <Ionicons name={on ? icon : `${icon}-outline`} size={21} color={on ? c.accent : c.tertiary} />
              <Text style={[type.caption, { fontSize: 11, marginTop: 2, color: on ? c.accent : c.secondary, fontWeight: on ? '600' : '500' }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, height: BAR, alignItems: 'center', justifyContent: 'center' },
  indicator: { position: 'absolute', top: 0, width: 22, height: 2.5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
});
