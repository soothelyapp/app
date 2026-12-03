import { useContext, useEffect, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from './motion';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContext } from '@react-navigation/native';
import Svg, { Path, Rect } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import Press from './Press';
import Sea, { squigPath } from './Sea';
import Sooth from './Sooth';
import { COLORS, FONT, SCENES, type } from '../theme';

// Shared v1.1 pieces: scene, header + help pill, GoButton, text button, poster type, bottom nav.

export const PAD = 24;

// A full screen: sky + sea behind, safe-area padded content on top.
// `sea` = props for <Sea> (or false for sky only). `scroll` makes the content scroll.
export function Scene({ scene = SCENES.mist, sea = {}, children, scroll, footer, contentStyle, bottomInset = 0 }) {
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: insets.top + 8, paddingHorizontal: PAD };
  return (
    <View style={{ flex: 1, backgroundColor: scene.sky0 }}>
      <StatusBar style={scene.dark ? 'light' : 'dark'} />
      {sea === false ? <Sea scene={scene} amp={0} base={2000} /> : <Sea scene={scene} {...sea} />}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[pad, { paddingBottom: insets.bottom + 32 + bottomInset }, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Rise>{children}</Rise>
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad, contentStyle]}><Rise style={{ flex: 1 }}>{children}</Rise></View>
      )}
      {footer ? <View style={{ position: 'absolute', left: PAD, right: PAD, bottom: insets.bottom + 28 + bottomInset }}>{footer}</View> : null}
    </View>
  );
}

// Big lowercase poster type. Wrap the words that should be bold in <B>.
export function Poster({ size = 'd1', color, style, children, ...rest }) {
  return <Text accessibilityRole="header" style={[type[size], { color }, style]} {...rest}>{children}</Text>;
}
export function B({ children }) {
  return <Text style={{ fontFamily: FONT.bold }}>{children}</Text>;
}
export function Small({ color, style, children, ...rest }) {
  return <Text style={[{ fontFamily: FONT.sans, fontSize: 12.5, lineHeight: 17, color }, style]} {...rest}>{children}</Text>;
}
export function Body({ color, style, children }) {
  return <Text style={[{ fontFamily: FONT.sans, fontSize: 15.5, lineHeight: 23, color }, style]}>{children}</Text>;
}

// --- icons (stroke, from the design's IC set)
const IC = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M15 5l-7 7 7 7',
  x: 'M6 6l12 12M18 6L6 18',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  refresh: 'M20 11a8 8 0 0 0-14.6-4M4 13a8 8 0 0 0 14.6 4M4 4v4h4M20 20v-4h-4',
  chev: 'M9 5l7 7-7 7',
};
export function Icon({ name, size = 20, color, fill = 'none', strokeWidth = 1.8 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={IC[name]} fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
export function PlayIcon({ size = 24, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z" fill={color} />
    </Svg>
  );
}
export function PauseIcon({ size = 24, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="6.5" y="5" width="4" height="14" rx="1.4" fill={color} />
      <Rect x="13.5" y="5" width="4" height="14" rx="1.4" fill={color} />
    </Svg>
  );
}
export function LighthouseIcon({ size = 20 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M9.2 21 10.3 8.6h3.4L14.8 21z" fill={COLORS.moon} />
      <Path d="M9.62 16.2h4.76l.3 3.1H9.32zM10.12 10.6h3.76l.22 2.4H9.9z" fill={COLORS.beacon} />
      <Rect x="10" y="5.4" width="4" height="3.2" rx=".5" fill={COLORS.apricot} />
      <Path d="M9.4 5.6 12 3.2l2.6 2.4z" fill={COLORS.beacon} />
    </Svg>
  );
}

// --- header
export function HelpPill({ scene, onPress }) {
  const nav = useContext(NavigationContext);
  return (
    <Press
      haptic
      scaleTo={0.94}
      onPress={onPress || (() => nav?.navigate('Support'))}
      accessibilityRole="button"
      accessibilityLabel="Get help now: the lighthouse"
      style={[s.help, { backgroundColor: scene.dark ? 'rgba(255,255,255,0.14)' : 'rgba(18,24,38,0.07)' }]}
    >
      <View style={s.helpDot}><LighthouseIcon size={20} /></View>
      <Text style={{ fontFamily: FONT.sansMedium, fontSize: 13, color: scene.fg }}>help</Text>
    </Press>
  );
}

export function RoundButton({ scene, icon = 'x', label = 'Close', onPress, size = 40 }) {
  const nav = useContext(NavigationContext);
  return (
    <Press
      haptic
      scaleTo={0.9}
      hitSlop={4}
      onPress={onPress || (() => nav?.goBack())}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: scene.dark ? 'rgba(255,255,255,0.14)' : 'rgba(18,24,38,0.07)' }}
    >
      <Icon name={icon} size={20} color={scene.fg} fill={icon === 'heart' ? 'none' : 'none'} />
    </Press>
  );
}

// Small lockup: simplified mark + wordmark.
export function Lockup({ scene, title = 'soothely', mark = true }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      {mark ? <Sooth size={38} label="Soothely" /> : null}
      <Text style={{ fontFamily: FONT.bold, fontSize: 19, letterSpacing: -0.6, paddingRight: 2, color: scene.fg }}>{title}</Text>
    </View>
  );
}

// Header row: left (close button, lockup or title), optional middle label, help pill right.
export function Header({ scene, left, title, middle, right, help = true, onHelp }) {
  return (
    <View style={s.hd}>
      <View style={{ flexShrink: 1 }}>{left ?? (title ? <Lockup scene={scene} title={title} mark={false} /> : null)}</View>
      {middle ? <Small color={scene.fg2} style={{ flex: 1, textAlign: 'center', paddingHorizontal: 8 }} numberOfLines={1}>{middle}</Small> : null}
      <View>{right ?? (help ? <HelpPill scene={scene} onPress={onHelp} /> : null)}</View>
    </View>
  );
}

// --- buttons
export function GoButton({ scene, onPress, label = 'Next', icon = 'arrow', size = 76, bg, fg, disabled }) {
  const B0 = bg ?? scene.fg;
  const F0 = fg ?? scene.sky0;
  const ring = useState(() => new Animated.Value(1))[0];
  const still = useReducedMotion();
  const tap = () => {
    if (!still) {
      ring.setValue(0);
      Animated.timing(ring, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    }
    onPress?.();
  };
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: B0,
          opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
          transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] }) }],
        }}
      />
      <Press
        haptic
        scaleTo={0.94}
        onPress={tap}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: B0, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.25 : 1 }}
      >
        {icon === 'play' ? <PlayIcon size={size * 0.32} color={F0} /> : icon === 'pause' ? <PauseIcon size={size * 0.32} color={F0} /> : <Icon name={icon} size={28} color={F0} />}
      </Press>
    </View>
  );
}

// Fades and lifts its children in once, on mount (skipped for reduced motion).
export function Rise({ children, delay = 0, style }) {
  const v = useState(() => new Animated.Value(0))[0];
  const still = useReducedMotion();
  useEffect(() => {
    if (still) return v.setValue(1);
    Animated.timing(v, { toValue: 1, duration: 520, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay, still]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

export function TextButton({ title, color, onPress, arrow, underline, style, size = 15, label }) {
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label || title} hitSlop={8} style={[{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>
      <Text style={{ fontFamily: FONT.sansMedium, fontSize: size, color, textDecorationLine: underline ? 'underline' : 'none' }}>{title}</Text>
      {arrow ? <Icon name="arrow" size={18} color={color} /> : null}
    </Press>
  );
}

// Progress lines (welcome, grounding).
export function Lines({ total, index, color, fill }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }} accessibilityLabel={`${index + 1} of ${total}`}>
      {Array.from({ length: total }).map((_, i) => {
        const on = fill ? i <= index : i === index;
        return <View key={i} style={{ width: on ? 30 : 16, height: 2, borderRadius: 1, backgroundColor: color, opacity: on ? 1 : 0.3 }} />;
      })}
    </View>
  );
}

// Plain row with divider, used for settings, ages and lists. Optional small sub line.
export function Row({ scene, title, sub, right, onPress, label, divider = true, style, titleStyle }) {
  const line = scene.dark ? 'rgba(244,239,230,0.14)' : 'rgba(18,24,38,0.09)';
  const body = (
    <>
      <View style={{ flex: 1 }}>
        <Text style={[{ fontFamily: FONT.display, fontSize: 19, letterSpacing: -0.3, color: scene.fg }, titleStyle]}>{title}</Text>
        {sub ? <Small color={scene.fg2}>{sub}</Small> : null}
      </View>
      {right}
    </>
  );
  const st = [s.row, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: line }, style];
  return onPress ? (
    <Press onPress={onPress} scaleTo={0.99} accessibilityRole="button" accessibilityLabel={label || title} style={st}>{body}</Press>
  ) : (
    <View style={st}>{body}</View>
  );
}

// Text choices with an underline on the selected one (colour, mode, voice, patterns).
export function Choices({ scene, options, value, onChange, gap = 14, size = 13.5 }) {
  return (
    <View style={{ flexDirection: 'row', gap, flexWrap: 'wrap' }} accessibilityRole="radiogroup">
      {options.map(([k, l]) => {
        const on = k === value;
        return (
          <Press key={k} onPress={() => onChange(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} hitSlop={10} style={{ paddingVertical: 4 }}>
            <Text style={{ fontFamily: FONT.sansMedium, fontSize: size, color: on ? scene.fg : scene.fg2, borderBottomWidth: 1, borderBottomColor: on ? scene.fg : 'transparent', paddingBottom: 2 }}>{l}</Text>
          </Press>
        );
      })}
    </View>
  );
}

// Segmented control: equal pills, the chosen one filled. Easier to read and hit than text tabs.
export function Segmented({ options, value, onChange, label, dark }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', backgroundColor: dark ? 'rgba(255,255,255,0.08)' : 'rgba(18,24,38,0.06)', borderRadius: 18, padding: 3 }}>
      {options.map(([k, l]) => {
        const on = k === value;
        return (
          <Press key={k} onPress={() => onChange(k)} scaleTo={0.95} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={l} hitSlop={4} style={{ minWidth: 52, height: 32, paddingHorizontal: 12, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (dark ? COLORS.moon : COLORS.night) : 'transparent' }}>
            <Text style={{ fontFamily: on ? FONT.sansSemi : FONT.sansMedium, fontSize: 13.5, color: on ? (dark ? COLORS.night : COLORS.moon) : dark ? '#9AA6B8' : COLORS.slate }}>{l}</Text>
          </Press>
        );
      })}
    </View>
  );
}

// Toggle in the design's style (night when on).
export function Toggle({ value, onChange, label, dark }) {
  return (
    <Press
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: !!value }}
      hitSlop={10}
      style={{ width: 44, height: 26, borderRadius: 13, backgroundColor: value ? (dark ? COLORS.apricot : COLORS.night) : dark ? '#3A4560' : '#C5CDD6', justifyContent: 'center' }}
    >
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF', marginLeft: value ? 21 : 3 }} />
    </Press>
  );
}

// --- bottom nav: a floating night pill with icons; the active tab sits in a moonlight
// circle that slides between tabs. Screen readers get the tab names.
export const NAV_H = 98; // pill (70) + gap above the home indicator
const NAV_ICONS = { home: 'home-outline', breathe: 'leaf-outline', tides: 'water-outline', me: 'person-outline' };
export function BottomNav({ scene, tabs, value, onChange }) {
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const still = useReducedMotion();
  const idx = Math.max(0, tabs.findIndex(([k]) => k === value));
  const x = useState(() => new Animated.Value(idx))[0];
  useEffect(() => {
    if (still) x.setValue(idx);
    else Animated.spring(x, { toValue: idx, useNativeDriver: true, speed: 14, bounciness: 6 }).start();
  }, [idx, still, x]);
  const itemW = w ? (w - 12) / tabs.length : 0;
  const dotW = Math.min(76, itemW - 4);
  const dotH = 58;
  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[s.nav, { bottom: Math.max(insets.bottom, 10) + 8, borderColor: scene.dark ? 'rgba(247,241,229,0.12)' : 'transparent' }]}
    >
      {itemW ? (
        <Animated.View
          pointerEvents="none"
          style={[s.navDot, { width: dotW, height: dotH, borderRadius: dotH / 2, left: 6 + (itemW - dotW) / 2, transform: [{ translateX: x.interpolate({ inputRange: [0, tabs.length - 1], outputRange: [0, itemW * (tabs.length - 1)] }) }] }]}
        />
      ) : null}
      {tabs.map(([k, l]) => {
        const on = k === value;
        return (
          <Press key={k} haptic onPress={() => onChange(k)} scaleTo={0.9} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={l} style={s.navItem}>
            <Ionicons name={NAV_ICONS[k] || 'ellipse-outline'} size={21} color={on ? COLORS.night : 'rgba(247,241,229,0.72)'} />
            <Text style={{ fontFamily: on ? FONT.sansSemi : FONT.sansMedium, fontSize: 11, marginTop: 2, color: on ? COLORS.night : 'rgba(247,241,229,0.72)' }}>{l}</Text>
          </Press>
        );
      })}
    </View>
  );
}

// Full-width pill button (Email, continue with yearly). `outline` for the quiet one.
export function Pill({ scene, title, onPress, outline, bg, fg, style, icon, disabled }) {
  const B0 = bg ?? (outline ? 'transparent' : scene.fg);
  const F0 = fg ?? (outline ? scene.fg : scene.sky0);
  return (
    <Press
      haptic
      scaleTo={0.97}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[{ height: 52, borderRadius: 26, backgroundColor: B0, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, opacity: disabled ? 0.4 : 1 }, outline && { borderWidth: 1, borderColor: scene.dark ? 'rgba(244,239,230,0.3)' : 'rgba(18,24,38,0.18)' }, style]}
    >
      {icon}
      <Text style={{ fontFamily: FONT.sansSemi, fontSize: 15, color: F0 }}>{title}</Text>
    </Press>
  );
}

// Big-type list with dividers; the selected row is bold with an apricot dot (18+ gate, choices).
export function PickList({ scene, options, value, onChange, size = 30, sub }) {
  const line = scene.dark ? 'rgba(244,239,230,0.14)' : 'rgba(18,24,38,0.1)';
  return (
    <View accessibilityRole="radiogroup">
      {options.map(([k, l, d]) => {
        const on = k === value;
        return (
          <Press key={k} onPress={() => onChange(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={l} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: line, minHeight: 48 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: on ? FONT.displaySemi : FONT.light, fontSize: size, lineHeight: size * 1.12, letterSpacing: -size * 0.03, color: on ? scene.fg : scene.fg2 }}>{l}</Text>
              {d && sub ? <Small color={scene.fg2}>{d}</Small> : null}
            </View>
            {on ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: COLORS.ember }} /> : null}
          </Press>
        );
      })}
    </View>
  );
}

export { squigPath };

const s = StyleSheet.create({
  hd: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  help: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingLeft: 6, paddingRight: 13, borderRadius: 20 },
  helpDot: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.night, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 },
  nav: { position: 'absolute', left: PAD, right: PAD, height: 70, borderRadius: 35, padding: 6, flexDirection: 'row', backgroundColor: COLORS.night, borderWidth: StyleSheet.hairlineWidth, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  navItem: { flex: 1, height: 58, alignItems: 'center', justifyContent: 'center' },
  navDot: { position: 'absolute', top: 6, backgroundColor: COLORS.moon },
});
