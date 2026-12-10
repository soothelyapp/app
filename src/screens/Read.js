import { useState } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Press from '../components/Press';
import { Badge, Button, Gradient, Group, IconButton, ListRow, Page, TopBar } from '../components/ui';
import { useStore } from '../store';
import { radius, type, useTheme } from '../theme';
import { useContent } from '../live';

const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });
const SIZES = [15, 17, 19, 21];

/* ---------- Library ---------- */
export function ReadList({ navigation }) {
  // Live reads (admin-managed); the bundled ones are the offline fallback.
  const { reads: READS } = useContent();
  const { c } = useTheme();
  const s = useStore();
  const [topic, setTopic] = useState('All');
  const topics = ['All', ...new Set(READS.map((r) => r.topic))];
  const list = topic === 'All' ? READS : READS.filter((r) => r.topic === topic);
  const [first, ...rest] = list;

  return (
    <Page>
      <TopBar title="Read" />
      <Text style={[type.largeTitle, { color: c.text, marginTop: 2 }]}>Quiet reads</Text>
      <Text style={[type.callout, { color: c.secondary, marginTop: 4 }]}>Short pieces for when you want to understand, not just cope.</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18, marginTop: 16 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 8 }}>
        {topics.map((t) => {
          const on = t === topic;
          return (
            <Press key={t} haptic scaleTo={0.95} onPress={() => setTopic(t)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={[styles.chip, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.line }]}>
              <Text style={[type.subhead, { color: on ? c.onAccent : c.text, fontWeight: '600' }]}>{t}</Text>
            </Press>
          );
        })}
      </ScrollView>

      {first ? (
        <Press scaleTo={0.985} onPress={() => navigation.navigate('Reader', { id: first.id })} accessibilityRole="button" style={[styles.feature, { backgroundColor: c.accentSoft }]}>
          <View style={styles.featureTop}>
            <Text style={[type.footnote, { color: c.accent, fontWeight: '600' }]}>{first.topic}</Text>
            <Text style={[type.footnote, { color: c.secondary }]}>{first.mins} min read</Text>
          </View>
          <Text style={[styles.featureTitle, { color: c.text, fontFamily: SERIF }]}>{first.title}</Text>
          <Text style={[type.subhead, { color: c.secondary, marginTop: 6 }]}>{first.dek}</Text>
          <View style={styles.featureFoot}>
            <Text style={[type.subhead, { color: c.accent, fontWeight: '600' }]}>{s.isRead?.(first.id) ? 'Read again' : 'Start reading'}</Text>
            <Ionicons name="book-outline" size={18} color={c.accent} />
          </View>
        </Press>
      ) : null}

      {rest.length ? (
        <>
          <View style={{ height: 14 }} />
          <Group>
            {rest.map((r, i) => (
              <ListRow
                key={r.id}
                icon={r.icon}
                title={r.title}
                sub={`${r.topic} · ${r.mins} min read${s.isRead?.(r.id) ? ' · Read' : ''}`}
                last={i === rest.length - 1}
                onPress={() => navigation.navigate('Reader', { id: r.id })}
              />
            ))}
          </Group>
        </>
      ) : null}
    </Page>
  );
}

/* ---------- Reader ---------- */
export function Reader({ navigation, route }) {
  const { reads: READS } = useContent();
  const r = READS.find((x) => x.id === route.params.id) || READS[0];
  const { c } = useTheme();
  const s = useStore();
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState(1);
  const [serif, setSerif] = useState(true);
  const [panel, setPanel] = useState(false);
  const progress = useState(() => new Animated.Value(0))[0];
  const idx = READS.findIndex((x) => x.id === r.id);
  const next = READS[(idx + 1) % READS.length];
  const fs = SIZES[size];

  const onScroll = (e) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const max = Math.max(1, contentSize.height - layoutMeasurement.height);
    progress.setValue(Math.min(1, Math.max(0, contentOffset.y / max)));
  };

  const finish = () => {
    s.markRead?.(r.id, r.mins);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    navigation.replace('Reader', { id: next.id });
  };

  return (
    <Gradient>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 18 }}>
        <TopBar
          title={r.topic}
          right={
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <IconButton icon="text-outline" size={36} label="Reading settings" tone={panel ? 'accent' : 'neutral'} onPress={() => setPanel(!panel)} />
              <IconButton icon={s.isSaved(r.id) ? 'bookmark' : 'bookmark-outline'} size={36} label="Save article" tone="accent" onPress={() => s.toggleSaved(r.id)} />
            </View>
          }
        />
        {panel ? (
          <View style={[styles.panel, { backgroundColor: c.card, borderColor: c.line }]}>
            <View style={styles.panelRow}>
              <Text style={[type.subhead, { color: c.secondary }]}>Text size</Text>
              <View style={styles.stepper}>
                <IconButton icon="remove" size={34} label="Smaller text" onPress={() => setSize(Math.max(0, size - 1))} />
                <Text style={[type.headline, { color: c.text, width: 34, textAlign: 'center' }]}>{fs}</Text>
                <IconButton icon="add" size={34} label="Larger text" onPress={() => setSize(Math.min(SIZES.length - 1, size + 1))} />
              </View>
            </View>
            <View style={[styles.panelRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.separator }]}>
              <Text style={[type.subhead, { color: c.secondary }]}>Typeface</Text>
              <View style={[styles.seg, { backgroundColor: c.cardAlt }]}>
                {[[true, 'Serif'], [false, 'Sans']].map(([v, t]) => (
                  <Press key={t} haptic onPress={() => setSerif(v)} accessibilityRole="button" accessibilityState={{ selected: serif === v }}
                    style={[styles.segItem, serif === v && { backgroundColor: c.card }]}>
                    <Text style={{ color: c.text, fontSize: 14, fontWeight: '600', fontFamily: v ? SERIF : undefined }}>{t}</Text>
                  </Press>
                ))}
              </View>
            </View>
          </View>
        ) : null}
      </View>
      <View style={[styles.bar, { backgroundColor: c.line }]}>
        <Animated.View style={[styles.barFill, { backgroundColor: c.accent, transform: [{ scaleX: progress }] }]} />
      </View>

      <ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 20, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <Text style={[type.footnote, { color: c.secondary }]}>{r.mins} min read</Text>
        <Text style={[styles.title, { color: c.text, fontFamily: serif ? SERIF : undefined, fontSize: fs + 11, lineHeight: (fs + 11) * 1.22 }]}>{r.title}</Text>
        <Text style={[{ color: c.secondary, fontSize: fs, lineHeight: fs * 1.5, marginTop: 8, fontStyle: 'italic', fontFamily: serif ? SERIF : undefined }]}>{r.dek}</Text>
        <View style={[styles.rule, { backgroundColor: c.line }]} />
        {r.body.map((para, i) => (
          <Text key={i} style={{ color: c.text, fontSize: fs, lineHeight: fs * 1.62, marginBottom: fs * 1.05, fontFamily: serif ? SERIF : undefined }}>
            {para}
          </Text>
        ))}
        <View style={[styles.rule, { backgroundColor: c.line, marginTop: 8 }]} />
        <Text style={[type.footnote, { color: c.secondary, marginBottom: 14 }]}>Up next: {next.title}</Text>
        <Button title="Finish and read next" onPress={finish} />
        <Button variant="text" title="Back to library" onPress={() => navigation.goBack()} />
      </ScrollView>
    </Gradient>
  );
}

const styles = StyleSheet.create({
  chip: { height: 34, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center' },
  feature: { marginTop: 16, padding: 18, borderRadius: radius.lg },
  featureTop: { flexDirection: 'row', justifyContent: 'space-between' },
  featureTitle: { fontSize: 24, lineHeight: 30, fontWeight: '600', marginTop: 10, letterSpacing: -0.3 },
  featureFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  panel: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  panelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8, minHeight: 52 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  seg: { flexDirection: 'row', padding: 3, borderRadius: 10 },
  segItem: { paddingHorizontal: 14, height: 32, borderRadius: 8, justifyContent: 'center' },
  bar: { height: 2, marginTop: 4 },
  barFill: { height: 2, width: '100%', transformOrigin: 'left' },
  title: { fontWeight: '600', marginTop: 6, letterSpacing: -0.4 },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: 18, width: 48 },
});
