import { useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Turtle from '../components/Turtle';
import Press from '../components/Press';
import { Card, Group, IconButton, ListRow } from '../components/ui';
import { useStore } from '../store';
import { radius, type, useTheme } from '../theme';
import { THOUGHTS } from '../content';
import { FEATURES } from '../features';

const ROUTINES = {
  Morning: { route: 'Morning', title: 'Morning Glow', sub: 'Five gentle affirmations to set the tone', icon: 'sunny-outline', mins: '5 min' },
  Evening: { route: 'Evening', title: 'Evening Unwind', sub: 'Reflect, let go and end the day kindly', icon: 'moon-outline', mins: '5 min' },
};

function dayPart() {
  const h = new Date().getHours();
  if (h < 12) return { hello: 'Good morning', featured: 'Morning', other: 'Evening' };
  if (h < 17) return { hello: 'Good afternoon', featured: 'Morning', other: 'Evening' };
  return { hello: 'Good evening', featured: 'Evening', other: 'Morning' };
}

export default function Home({ nav }) {
  const { c } = useTheme();
  const s = useStore();
  const [t, setT] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const part = dayPart();
  const featured = ROUTINES[part.featured];
  const other = ROUTINES[part.other];
  const date = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  const nextThought = () => {
    Animated.timing(fade, { toValue: 0, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      setT((x) => (x + 1) % THOUGHTS.length);
      Animated.timing(fade, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    });
  };

  return (
    <View>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Turtle size={38} />
          <Text style={[type.title3, { color: c.text, fontWeight: '800', letterSpacing: -0.4 }]}>Soothely</Text>
        </View>
        <IconButton icon="call" tone="help" label="Get support now" onPress={() => nav.navigate('Support')} />
        <IconButton icon="settings-outline" label="Settings" onPress={() => nav.navigate('Settings')} />
      </View>

      <View style={styles.hello}>
        <View style={{ flex: 1 }}>
          <Text style={[type.footnote, { color: c.secondary }]}>{date}</Text>
          <Text style={[type.largeTitle, { color: c.text, marginTop: 2 }]} numberOfLines={2}>
            {part.hello}, {s.displayName}
          </Text>
        </View>
        <Turtle size={92} />
      </View>

      {/* Focal point of the screen: the one action for a hard moment. */}
      <Press haptic scaleTo={0.985} onPress={() => nav.navigate('ComfortMe')} accessibilityRole="button" style={[styles.comfort, { backgroundColor: c.accent }]}>
        <View style={{ flex: 1 }}>
          <Text style={[type.title3, { color: c.onAccent }]}>Comfort me now</Text>
          <Text style={[type.subhead, { color: c.onAccent, opacity: 0.82, marginTop: 3 }]}>
            Overwhelmed, upset or just not okay? A 10 minute reset, one step at a time.
          </Text>
        </View>
        <View style={[styles.heart, { borderColor: c.onAccent }]}>
          <Ionicons name="heart" size={20} color={c.onAccent} />
        </View>
      </Press>

      {FEATURES.sooth ? (
        <Card onPress={() => nav.navigate('Chat')} style={styles.chat}>
          <View style={[styles.chatIcon, { backgroundColor: c.accentSoft }]}>
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={c.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>Talk to Sooth</Text>
            <Text style={[type.footnote, { color: c.secondary }]}>Say what is on your mind. No judgement.</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={c.tertiary} />
        </Card>
      ) : null}

      <Text style={[type.footnote, styles.label, { color: c.secondary }]}>Up next for you</Text>
      <Press scaleTo={0.985} onPress={() => nav.navigate(featured.route)} accessibilityRole="button" style={[styles.featured, { backgroundColor: c.warmSoft }]}>
        <Ionicons name={featured.icon} size={26} color={c.warm} />
        <View style={{ flex: 1 }}>
          <Text style={[type.title3, { color: c.text }]}>{featured.title}</Text>
          <Text style={[type.subhead, { color: c.secondary, marginTop: 2 }]}>{featured.sub}</Text>
        </View>
        <Text style={[type.footnote, { color: c.warm, fontWeight: '600' }]}>{featured.mins}</Text>
      </Press>

      <View style={{ height: 12 }} />
      <Group>
        <ListRow icon="leaf-outline" title="Breathe" sub="Box, calm, relaxing and sleep breaths" onPress={() => nav.navigate('Breathe')} />
        <ListRow icon="walk-outline" title="Mindful walk" sub="Timer, steps and a gentle alert when done" onPress={() => nav.navigate('Walk')} />
        <ListRow icon="book-outline" title="Read" sub="Short, calm reads on anxiety, sleep and more" onPress={() => nav.navigate('ReadList')} />
        <ListRow icon="timer-outline" title="Tiny resets" sub="One to five minute things that help" onPress={() => nav.navigate('TinyResets')} />
        <ListRow icon={other.icon} title={other.title} sub={other.sub} onPress={() => nav.navigate(other.route)} last />
      </Group>

      <View style={[styles.thought, { borderColor: c.line }]}>
        <View style={styles.thoughtTop}>
          <Text style={[type.footnote, { color: c.secondary }]}>A thought for today</Text>
          <IconButton icon="refresh" size={32} label="Show another thought" onPress={nextThought} />
        </View>
        <Animated.Text style={[styles.quote, { color: c.text, opacity: fade }]}>{THOUGHTS[t]}</Animated.Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  hello: { flexDirection: 'row', alignItems: 'center', marginTop: 10, marginBottom: 16 },
  comfort: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 18, paddingHorizontal: 18, borderRadius: radius.lg },
  heart: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', opacity: 0.9 },
  chat: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, paddingVertical: 13 },
  chatIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: '600', marginTop: 24, marginBottom: 8, marginLeft: 4 },
  featured: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: radius.lg },
  thought: { marginTop: 4, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  thoughtTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  quote: { fontSize: 19, lineHeight: 27, fontWeight: '500', letterSpacing: -0.3, marginTop: 6, fontStyle: 'italic' },
});
