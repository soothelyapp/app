import { memo, useContext } from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContext } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Path, G, Ellipse } from 'react-native-svg';
import Press from './Press';
import { radius, type, useTheme } from '../theme';

// Page background: a faint tint at the top fading into the paper colour, so the
// header area reads as a calm "sky" without a loud gradient.
export function Gradient({ style, children }) {
  const { c } = useTheme();
  return (
    <LinearGradient colors={c.gradient} locations={[0, 0.35, 1]} style={[{ flex: 1 }, style]}>
      {children}
    </LinearGradient>
  );
}

function Sprig({ x, y, s = 1, flip, color }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <Path d="M0 0 Q2 -30 -2 -62" stroke={color} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <Ellipse cx="-9" cy="-20" rx="9" ry="4" transform="rotate(-35 -9 -20)" fill={color} />
      <Ellipse cx="8" cy="-30" rx="9" ry="4" transform="rotate(35 8 -30)" fill={color} />
      <Ellipse cx="-8" cy="-42" rx="8" ry="3.6" transform="rotate(-40 -8 -42)" fill={color} />
      <Ellipse cx="6" cy="-52" rx="7" ry="3.4" transform="rotate(40 6 -52)" fill={color} />
      <Ellipse cx="-2" cy="-64" rx="3.2" ry="6" fill={color} />
    </G>
  );
}

// Identity motif from the brand mockups: soft hills with sprigs. Used only on
// threshold moments (splash, onboarding, completion), not on working screens.
export const Hills = memo(function Hills({ height = 120, sprigs = true }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={[styles.hills, { height }]}>
      <Svg width={width} height={height} viewBox={`0 0 390 ${height}`} preserveAspectRatio="none">
        <Path d={`M0 ${height * 0.45} C90 ${height * 0.2} 170 ${height * 0.62} 260 ${height * 0.4} C320 ${height * 0.26} 360 ${height * 0.36} 390 ${height * 0.3} L390 ${height} L0 ${height} Z`} fill={c.hill} />
        <Path d={`M0 ${height * 0.7} C110 ${height * 0.5} 210 ${height * 0.82} 390 ${height * 0.58} L390 ${height} L0 ${height} Z`} fill={c.hill2} opacity="0.7" />
        {sprigs ? (
          <>
            <Sprig x={28} y={height} s={0.75} color={c.leaf} />
            <Sprig x={46} y={height} s={0.5} flip color={c.leaf} />
            <Sprig x={362} y={height} s={0.8} flip color={c.leaf} />
            <Sprig x={344} y={height} s={0.5} color={c.leaf} />
          </>
        ) : null}
      </Svg>
    </View>
  );
});

export function Page({ children, scroll = true, hills = false, contentStyle, footer }) {
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: insets.top + 6, paddingHorizontal: 18, paddingBottom: footer ? 12 : insets.bottom + 24 };
  return (
    <Gradient>
      {hills ? <Hills /> : null}
      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={[pad, contentStyle]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad, contentStyle]}>{children}</View>
      )}
      {footer ? <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>{footer}</View> : null}
    </Gradient>
  );
}

// Round icon button for headers (back, settings, call). 40pt visual inside a 44pt+ touch area.
export function IconButton({ icon, onPress, label, tone = 'neutral', size = 40 }) {
  const { c } = useTheme();
  const bg = tone === 'help' ? c.dangerSoft : tone === 'accent' ? c.accentSoft : c.card;
  const fg = tone === 'help' ? c.danger : tone === 'accent' ? c.accent : c.text;
  return (
    <Press
      haptic
      scaleTo={0.9}
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' },
        tone === 'neutral' && { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line },
      ]}
    >
      <Ionicons name={icon} size={Math.round(size * 0.47)} color={fg} />
    </Press>
  );
}

export function TopBar({ title, sub, right, back = true, onBack }) {
  const nav = useContext(NavigationContext); // undefined during onboarding (outside the navigator)
  const { c } = useTheme();
  return (
    <View style={styles.topbar}>
      <View style={styles.side}>
        {back ? <IconButton icon="chevron-back" label="Back" size={38} onPress={onBack || (() => nav?.goBack())} /> : null}
      </View>
      <View style={{ flex: 1, alignItems: 'center' }}>
        {title ? <Text style={[type.headline, { color: c.text }]} numberOfLines={1}>{title}</Text> : null}
        {sub ? <Text style={[type.caption, { color: c.secondary }]}>{sub}</Text> : null}
      </View>
      <View style={[styles.side, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  );
}

// Primary = solid accent (the one place the accent fills a large area). Outline and text are quieter.
export function Button({ title, onPress, icon, variant = 'primary', disabled, style }) {
  const { c } = useTheme();
  if (variant === 'primary') {
    return (
      <Press haptic onPress={onPress} disabled={disabled} accessibilityRole="button" style={[styles.btn, { backgroundColor: c.accent, opacity: disabled ? 0.4 : 1 }, style]}>
        {icon ? <Ionicons name={icon} size={17} color={c.onAccent} /> : null}
        <Text style={[type.headline, { color: c.onAccent }]}>{title}</Text>
      </Press>
    );
  }
  if (variant === 'outline') {
    return (
      <Press haptic onPress={onPress} accessibilityRole="button" style={[styles.btn, { borderWidth: 1, borderColor: c.line, backgroundColor: c.card }, style]}>
        {icon ? <Ionicons name={icon} size={17} color={c.text} /> : null}
        <Text style={[type.headline, { color: c.text }]}>{title}</Text>
      </Press>
    );
  }
  return (
    <Press onPress={onPress} accessibilityRole="button" style={[styles.btnText, style]}>
      <Text style={[type.subhead, { color: c.accent, fontWeight: '600' }]}>{title}</Text>
    </Press>
  );
}

// Cards sit flat on the page with a hairline edge; elevation is reserved for the tab bar.
export function Card({ children, style, onPress, tint }) {
  const { c } = useTheme();
  const bg = tint ? c.tints[tint].bg : c.card;
  const s = [styles.card, { backgroundColor: bg }, !tint && { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }, style];
  return onPress ? <Press onPress={onPress} scaleTo={0.985} accessibilityRole="button" style={s}>{children}</Press> : <View style={s}>{children}</View>;
}

export function Badge({ icon, tint = 'lilac', size = 40 }) {
  const { c } = useTheme();
  const t = c.tints[tint];
  return (
    <View style={{ width: size, height: size, borderRadius: Math.round(size * 0.32), backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={Math.round(size * 0.48)} color={t.fg} />
    </View>
  );
}

export function ListRow({ icon, tint = 'lilac', title, sub, onPress, right, last }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} scaleTo={0.99} accessibilityRole="button" style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.separator }]}>
      {icon ? <Badge icon={icon} tint={tint} size={34} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={[type.headline, { color: c.text }]}>{title}</Text>
        {sub ? <Text style={[type.footnote, { color: c.secondary }]}>{sub}</Text> : null}
      </View>
      {right ?? <Ionicons name="chevron-forward" size={16} color={c.tertiary} />}
    </Press>
  );
}

export function Group({ title, children }) {
  const { c } = useTheme();
  return (
    <View style={{ marginBottom: 20 }}>
      {title ? <Text style={[type.footnote, { color: c.secondary, fontWeight: '600', marginLeft: 4, marginBottom: 7 }]}>{title}</Text> : null}
      <View style={[styles.group, { backgroundColor: c.card, borderColor: c.line }]}>{children}</View>
    </View>
  );
}

export function Choice({ icon, title, sub, selected, onPress, tint = 'lilac' }) {
  const { c } = useTheme();
  return (
    <Press
      haptic
      scaleTo={0.985}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.choice, { backgroundColor: selected ? c.accentSoft : c.card, borderColor: selected ? c.accent : c.line }]}
    >
      {icon ? <Badge icon={icon} tint={tint} size={34} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={[type.headline, { color: c.text }]}>{title}</Text>
        {sub ? <Text style={[type.footnote, { color: c.secondary }]}>{sub}</Text> : null}
      </View>
      <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={selected ? c.accent : c.tertiary} />
    </Press>
  );
}

export function Steps({ total, index, style }) {
  const { c } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', gap: 5 }, style]}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= index ? c.accent : c.line }} />
      ))}
    </View>
  );
}

export function Dots({ total, index }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={{ width: i === index ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === index ? c.accent : c.line }} />
      ))}
    </View>
  );
}

export function Meta({ items }) {
  const { c } = useTheme();
  return (
    <View style={[styles.meta, { backgroundColor: c.card, borderColor: c.line }]}>
      {items.map(([icon, label], i) => (
        <View key={label} style={[styles.metaItem, i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: c.separator }]}>
          <Ionicons name={icon} size={18} color={c.secondary} />
          <Text style={[type.footnote, { color: c.secondary, marginTop: 3 }]}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export function H({ children, style, size = 'title' }) {
  const { c } = useTheme();
  return <Text style={[type[size], { color: c.text, textAlign: 'center' }, style]}>{children}</Text>;
}

export function P({ children, style, center = true }) {
  const { c } = useTheme();
  return <Text style={[type.callout, { color: c.secondary, textAlign: center ? 'center' : 'left' }, style]}>{children}</Text>;
}

const styles = StyleSheet.create({
  hills: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  topbar: { flexDirection: 'row', alignItems: 'center', height: 46, marginBottom: 6 },
  side: { width: 60 },
  btn: { height: 50, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnText: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, minHeight: 56 },
  group: { borderRadius: radius.md, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, marginBottom: 8 },
  meta: { flexDirection: 'row', borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 11 },
  metaItem: { flex: 1, alignItems: 'center' },
});
