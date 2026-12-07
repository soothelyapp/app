import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, FlatList, KeyboardAvoidingView, Linking, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Turtle from '../components/Turtle';
import Press from '../components/Press';
import { Gradient, IconButton } from '../components/ui';
import { useStore } from '../store';
import { radius, shadow, type, useTheme } from '../theme';

// Sooth: a scripted, on-device comfort companion for the demo.
// Replies are chosen by simple keyword matching; no data leaves the phone.

import { CRISIS } from '../content';
import { posthog } from '../config/posthog';

const TOPICS = [
  {
    match: /(anx|panic|worr|nervous|scared|fear|overthink)/i,
    reply: (n) => `That sounds really uncomfortable, ${n}. Anxiety can make everything feel urgent. Let’s slow your body down first: breathe in for 4, and out for 6. Your out-breath tells your body it’s safe.`,
    follow: 'Would you like to do a short guided breathing exercise with me?',
    action: { label: 'Start Calm Breath (4-6)', icon: 'leaf', route: 'BreatheSession', params: { k: 'calm' } },
    chips: ['What is making me anxious?', 'Help me ground myself', 'I feel a bit better'],
  },
  {
    match: /(sleep|insomnia|awake|tired|can'?t rest|night)/i,
    reply: () => 'Trouble sleeping is exhausting, and lying awake can make the mind race even more. Try putting the phone face down after this, and let your exhale be twice as long as your inhale.',
    follow: 'A Sleep Breath (4-4-8) can help your body wind down.',
    action: { label: 'Start Sleep Breath', icon: 'moon', route: 'BreatheSession', params: { k: 'sleep' } },
    chips: ['My mind keeps racing', 'Give me a calming thought', 'Thanks, Sooth'],
  },
  {
    match: /(sad|low|down|depress|cry|empty|hopeless|lonely|alone)/i,
    reply: (n) => `I’m really glad you told me, ${n}. Feeling low is heavy, and you don’t have to carry it alone right now. It’s okay to not be okay today.`,
    follow: 'Would a gentle 10-minute comfort reset help? Or we can just keep talking.',
    action: { label: 'Open Comfort Reset', icon: 'heart', route: 'FeelingIntro', params: { k: 'sad' } },
    chips: ['I just want to talk', 'Why do I feel like this?', 'Tell me something kind'],
  },
  {
    match: /(angry|anger|mad|furious|annoyed|irritat|frustrat)/i,
    reply: () => 'Anger usually means something important to you was crossed. That’s valid. Before acting on it, let’s give it a little space: unclench your jaw and drop your shoulders.',
    follow: 'An Anger Reset walks you through releasing it, step by step.',
    action: { label: 'Open Anger Reset', icon: 'flame', route: 'FeelingIntro', params: { k: 'angry' } },
    chips: ['Someone upset me', 'How do I calm down fast?', 'I feel calmer'],
  },
  {
    match: /(stress|work|exam|study|deadline|pressure|overwhelm|too much|busy)/i,
    reply: () => 'When everything piles up, the mind tries to hold it all at once. Let’s shrink it: what is the one smallest thing you could do in the next 10 minutes?',
    follow: 'If it helps, a quick 5-4-3-2-1 grounding brings you back to the present.',
    action: { label: 'Try 5-4-3-2-1 Grounding', icon: 'eye', route: 'Grounding' },
    chips: ['Help me prioritise', 'I need a break', 'Give me a calming thought'],
  },
  {
    match: /(vent|talk|listen|just want)/i,
    reply: () => 'I’m here, and I’m listening. Take your time and write whatever comes. There’s no right way to say it.',
    chips: ['Today was hard', 'I don’t know where to start', 'Thank you'],
  },
  {
    match: /(ground|present|calm down|breath)/i,
    reply: () => 'Let’s try it together. Look around and name 5 things you can see. Then 4 things you can touch. Go slowly; there’s no rush.',
    action: { label: 'Open guided grounding', icon: 'eye', route: 'Grounding' },
    chips: ['That helped', 'Still feel shaky', 'Give me a calming thought'],
  },
  {
    match: /(kind|calming thought|quote|positive|affirm)/i,
    reply: () => 'Here’s one for you: “You don’t have to have it all figured out to move forward. Small steps still count.”',
    action: { label: 'More Morning Affirmations', icon: 'sunny', route: 'Affirmations' },
    chips: ['Another one', 'Thank you', 'I want to talk'],
  },
  {
    match: /(better|calmer|thank|thanks|helped|good)/i,
    reply: (n) => `I’m really glad, ${n}. You took a moment for yourself, and that matters. I’m here any time you need me.`,
    chips: ['Show me Tiny Resets', 'Bye for now'],
  },
  {
    match: /(tiny reset)/i,
    reply: () => 'Tiny Resets are one-to-five-minute things that make a real difference: a glass of water, fresh air, one song you love.',
    action: { label: 'Open Tiny Resets', icon: 'timer-outline', route: 'TinyResets' },
    chips: ['Thanks, Sooth'],
  },
];

const FALLBACK = {
  reply: () => 'Thank you for sharing that with me. Can you tell me a little more about how it’s making you feel right now?',
  chips: ['I feel anxious', 'I feel low', 'I’m stressed', 'I can’t sleep'],
};

const START_CHIPS = ['I’m feeling anxious', 'I can’t sleep', 'I feel low', 'I’m stressed about work', 'I just need to vent'];

const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);

function respond(text, name) {
  if (CRISIS.test(text)) {
    const out = [
      { from: 'bot', text: `${cap(name)}, I’m really sorry you’re feeling this much pain. You matter, and you deserve support from a real person right now.` },
      { from: 'bot', kind: 'crisis' },
    ];
    out.chips = ['I want to keep talking', 'Help me ground myself'];
    return out;
  }
  const t = TOPICS.find((x) => x.match.test(text)) || FALLBACK;
  const out = [{ from: 'bot', text: t.reply(name) }];
  if (t.follow) out.push({ from: 'bot', text: t.follow });
  if (t.action) out.push({ from: 'bot', kind: 'action', action: t.action });
  out.chips = t.chips;
  return out;
}

function Typing() {
  const { c } = useTheme();
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loops = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 160),
          Animated.timing(d, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(d, { toValue: 0.3, duration: 320, useNativeDriver: true }),
          Animated.delay((2 - i) * 160),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, []);
  return (
    <View style={[styles.bubble, styles.bot, { backgroundColor: c.card, flexDirection: 'row', gap: 5, paddingVertical: 14 }]}>
      {dots.map((d, i) => (
        <Animated.View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.secondary, opacity: d, transform: [{ scale: d }] }} />
      ))}
    </View>
  );
}

export default function Chat({ navigation }) {
  const { c } = useTheme();
  const s = useStore();
  const insets = useSafeAreaInsets();
  const name = s.displayName;
  const [msgs, setMsgs] = useState([
    { id: 'm0', from: 'bot', text: `Hi ${name}, I’m Sooth. I’m here to listen, without judgement.` },
    { id: 'm1', from: 'bot', text: 'How are you feeling right now? You can type anything, or tap one of the options below.' },
  ]);
  const [chips, setChips] = useState(START_CHIPS);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const list = useRef(null);
  const timers = useRef([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const send = (raw) => {
    const t = raw.trim();
    if (!t || typing) return;
    Haptics.selectionAsync();
    posthog?.capture('chat_message_sent');
    setText('');
    setChips([]);
    setMsgs((m) => [...m, { id: `u${Date.now()}`, from: 'me', text: t }]);
    const replies = respond(t, name);
    setTyping(true);
    let delay = 900;
    replies.forEach((r, k) => {
      timers.current.push(
        setTimeout(() => {
          setMsgs((m) => [...m, { ...r, id: `b${Date.now()}${k}` }]);
          if (k === replies.length - 1) {
            setTyping(false);
            setChips(replies.chips || ['I feel a bit better', 'Thank you']);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }
        }, delay),
      );
      delay += 700 + Math.min(1200, (r.text?.length || 40) * 12);
    });
  };

  const render = ({ item }) => {
    if (item.kind === 'crisis') {
      return (
        <View style={[styles.card, { backgroundColor: c.dangerSoft }]}>
          <Text style={[type.headline, { color: c.text }]}>Talk to someone now</Text>
          <Text style={[type.footnote, { color: c.secondary, marginTop: 2, marginBottom: 10 }]}>Free, confidential, 24×7 in India.</Text>
          {[['Tele-MANAS', '14416'], ['KIRAN', '18005990019'], ['Emergency', '112']].map(([n, num]) => (
            <Press key={num} haptic onPress={() => Linking.openURL(`tel:${num}`)} style={[styles.callRow, { backgroundColor: c.card }]}>
              <Ionicons name="call" size={18} color={c.danger} />
              <Text style={[type.headline, { color: c.text, flex: 1, fontSize: 15 }]}>{n}</Text>
              <Text style={[type.subhead, { color: c.secondary }]}>{num === '18005990019' ? '1800-599-0019' : num}</Text>
            </Press>
          ))}
          <Press onPress={() => navigation.navigate('Support')} style={{ marginTop: 8 }}>
            <Text style={[type.subhead, { color: c.accent, fontWeight: '600' }]}>More ways to get support →</Text>
          </Press>
        </View>
      );
    }
    if (item.kind === 'action') {
      const a = item.action;
      return (
        <Press haptic onPress={() => navigation.navigate(a.route, a.params)} style={[styles.action, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
          <Ionicons name={a.icon} size={18} color={c.accent} />
          <Text style={[type.subhead, { color: c.accent, fontWeight: '700', flex: 1 }]}>{a.label}</Text>
          <Ionicons name="arrow-forward" size={16} color={c.accent} />
        </Press>
      );
    }
    const me = item.from === 'me';
    return (
      <View style={[styles.bubble, me ? styles.me : styles.bot, { backgroundColor: me ? c.accent : c.card }, !me && { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}>
        <Text style={[type.callout, { color: me ? c.onAccent : c.text }]}>{item.text}</Text>
      </View>
    );
  };

  return (
    <Gradient>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: insets.top + 6, borderBottomColor: c.separator }]}>
          <Press haptic scaleTo={0.9} onPress={() => navigation.goBack()} style={[styles.back, { backgroundColor: c.card }]} accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={22} color={c.text} />
          </Press>
          <View style={[styles.avatar, { backgroundColor: c.accentSoft }]}>
            <Turtle size={40} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: c.text }]}>Sooth</Text>
            <Text style={[type.caption, { color: typing ? c.accent : c.secondary }]}>{typing ? 'typing…' : 'Your comfort companion'}</Text>
          </View>
          <IconButton icon="call" tone="help" size={36} label="Get support now" onPress={() => navigation.navigate('Support')} />
        </View>

        <FlatList
          ref={list}
          data={msgs}
          keyExtractor={(m) => m.id}
          renderItem={render}
          contentContainerStyle={{ padding: 16 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={
            <Text style={[type.caption, styles.note, { color: c.tertiary }]}>
              Sooth is a supportive companion, not a therapist. In an emergency, tap the call button.
            </Text>
          }
          ListFooterComponent={typing ? <Typing /> : null}
          showsVerticalScrollIndicator={false}
        />

        {chips.length ? (
          <FlatList
            horizontal
            data={chips}
            keyExtractor={(x) => x}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 10 }}
            style={{ flexGrow: 0 }}
            renderItem={({ item }) => (
              <Press haptic scaleTo={0.95} onPress={() => send(item)} style={[styles.chip, { borderColor: c.accent, backgroundColor: c.card }]}>
                <Text style={[type.subhead, { color: c.accent, fontWeight: '600' }]}>{item}</Text>
              </Press>
            )}
          />
        ) : null}

        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 10), borderTopColor: c.separator, backgroundColor: c.bg }]}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Type how you feel…"
            placeholderTextColor={c.tertiary}
            selectionColor={c.accent}
            multiline
            style={[type.body, styles.input, { color: c.text, backgroundColor: c.card, borderColor: c.separator }]}
          />
          <Press
            scaleTo={0.88}
            disabled={!text.trim() || typing}
            onPress={() => send(text)}
            style={[styles.send, { backgroundColor: text.trim() && !typing ? c.accent : c.separator }]}
            accessibilityLabel="Send"
          >
            <Ionicons name="arrow-up" size={20} color={text.trim() && !typing ? c.onAccent : c.tertiary} />
          </Press>
        </View>
      </KeyboardAvoidingView>
    </Gradient>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  sos: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 30, borderRadius: radius.pill },
  note: { textAlign: 'center', marginBottom: 8, paddingHorizontal: 20 },
  bubble: { marginBottom: 8, maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  bot: { alignSelf: 'flex-start', borderBottomLeftRadius: 6 },
  me: { alignSelf: 'flex-end', borderBottomRightRadius: 6 },
  action: { marginBottom: 8, alignSelf: 'flex-start', maxWidth: '86%', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 11, borderRadius: radius.md, borderWidth: 1.5 },
  card: { marginBottom: 8, alignSelf: 'stretch', borderRadius: radius.lg, padding: 14 },
  callRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.sm, marginBottom: 6 },
  chip: { paddingHorizontal: 14, height: 38, borderRadius: radius.pill, borderWidth: 1.5, justifyContent: 'center' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 42, maxHeight: 120, borderRadius: 21, borderWidth: 1, paddingHorizontal: 16, paddingTop: 9, paddingBottom: 9 },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
