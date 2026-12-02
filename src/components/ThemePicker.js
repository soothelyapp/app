import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import Press from './Press';
import Turtle from './Turtle';
import { PALETTES, radius, type, useTheme } from '../theme';

// Grid of looks with a mini preview of each, plus a Light / Dark / System switch.
export function LookGrid() {
  const { c, palette, setPalette, mode } = useTheme();
  return (
    <View style={styles.grid}>
      {Object.entries(PALETTES).map(([key, p]) => {
        const on = palette === key;
        const v = mode === 'dark' ? p.dark : p.light;
        return (
          <Press key={key} haptic scaleTo={0.96} onPress={() => setPalette(key)} style={[styles.cell, { borderColor: on ? c.accent : c.line, backgroundColor: c.card }]}>
            <LinearGradient colors={[v.top, v.bg]} style={styles.preview}>
              <Turtle size={58} />
              <View style={[styles.mini, { backgroundColor: v.card, borderColor: v.line }]}>
                <View style={[styles.fakeLine, { backgroundColor: v.text, width: '55%', opacity: 0.85 }]} />
                <View style={[styles.fakeLine, { backgroundColor: v.secondary, width: '80%', opacity: 0.5 }]} />
                <View style={[styles.fakeBtn, { backgroundColor: v.accent }]} />
              </View>
            </LinearGradient>
            <View style={styles.meta}>
              <View style={{ flex: 1 }}>
                <Text style={[type.headline, { color: c.text, fontSize: 15 }]}>{p.name}</Text>
                <Text style={[type.caption, { color: c.secondary }]}>{p.sub}</Text>
              </View>
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? c.accent : c.tertiary} />
            </View>
          </Press>
        );
      })}
    </View>
  );
}

export function ModeSwitch() {
  const { c, mode, setMode } = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: c.cardAlt }]}>
      {[['light', 'sunny-outline', 'Light'], ['dark', 'moon-outline', 'Dark'], ['system', 'phone-portrait-outline', 'System']].map(([k, icon, t]) => {
        const on = mode === k;
        return (
          <Press key={k} haptic scaleTo={0.96} onPress={() => setMode(k)} style={[styles.seg, on && { backgroundColor: c.card }]}>
            <Ionicons name={icon} size={17} color={on ? c.accent : c.secondary} />
            <Text style={[type.subhead, { color: on ? c.text : c.secondary, fontWeight: '600' }]}>{t}</Text>
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { width: '47.5%', flexGrow: 1, borderRadius: radius.md, borderWidth: 1.5, overflow: 'hidden' },
  preview: { height: 120, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  mini: { alignSelf: 'stretch', borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, padding: 7, gap: 4 },
  fakeBtn: { height: 10, borderRadius: 4, marginTop: 2 },
  fakeLine: { height: 4, borderRadius: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', padding: 10, gap: 6 },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.md },
  seg: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', height: 40, borderRadius: radius.sm },
});
