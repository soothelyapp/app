import { useContext, useEffect, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from './motion';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContext } from '@react-navigation/native';
import Svg, { Path, Rect } from 'react-native-svg';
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
// Small bottom padding prevents Android from clipping antialiased descenders on bold glyphs.
export function Poster({ size = 'd1', color, style, children, ...rest }) {
  return <Text accessibilityRole="header" style={[type[size], { color, paddingBottom: 2 }, style]} {...rest}>{children}</Text>;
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
export const IC = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M15 5l-7 7 7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6L6 18',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  refresh: 'M20 11a8 8 0 0 0-14.6-4M4 13a8 8 0 0 0 14.6 4M4 4v4h4M20 20v-4h-4',
  chev: 'M9 5l7 7-7 7',
  // Bottom bar and me-tab icons, drawn in the same 24-grid, 1.8 round stroke as the rest,
  // so the app has one icon voice instead of a stock library next to its own set.
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5',
  leaf: 'M20 4C10 4 5 9 5 16c0 1.4.3 2.6.8 3.6C13 19 20 14 20 4zM5.8 19.6 12 13',
  drop: 'M12 3.5c3.5 4.2 6 7.6 6 10.5a6 6 0 0 1-12 0c0-2.9 2.5-6.3 6-10.5z',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  contrast: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M12 7h4M12 11h5.5M12 15h5M12 19h2',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .9-1 1.6v.4M12 17h.01',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  playc: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 8.5v7l5.5-3.5z',
  shield: 'M12 3l7 3v5.5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6zM9 12l2.2 2.2L15.5 10',
  // Plus = "go deeper": waves, the app's own motif, instead of a generic sparkle.
  waves: 'M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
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

export function GoogleMark({ size = 18 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <Path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </Svg>
  );
}

// --- header
export function HelpPill({ scene, onPress, compact }) {
  const nav = useContext(NavigationContext);
  const bg = scene.dark ? 'rgba(255,255,255,0.14)' : 'rgba(18,24,38,0.07)';
  if (compact) {
    return (
      <Press
        haptic
        scaleTo={0.94}
        hitSlop={4}
        onPress={onPress || (() => nav?.navigate('Support'))}
        accessibilityRole="button"
        accessibilityLabel="Get help now: the lighthouse"
        style={[s.helpCompact, { backgroundColor: bg }]}
      >
        <View style={s.helpDot}><LighthouseIcon size={20} /></View>
      </Press>
    );
  }
  return (
    <Press
      haptic
      scaleTo={0.94}
      onPress={onPress || (() => nav?.navigate('Support'))}
      accessibilityRole="button"
      accessibilityLabel="Get help now: the lighthouse"
      style={[s.help, { backgroundColor: bg }]}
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
  const rightSlot = right && help ? (
    <View style={s.hdRight}>
      {right}
      <HelpPill scene={scene} onPress={onHelp} compact />
    </View>
  ) : (
    right ?? (help ? <HelpPill scene={scene} onPress={onHelp} /> : null)
  );
  return (
    <View style={s.hd}>
      <View style={{ flexShrink: 1 }}>{left ?? (title ? <Lockup scene={scene} title={title} mark={false} /> : null)}</View>
      {middle ? <Small color={scene.fg2} style={{ flex: 1, textAlign: 'center', paddingHorizontal: 8 }} numberOfLines={1}>{middle}</Small> : null}
      <View>{rightSlot}</View>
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

export function TextButton({ title, color, onPress, arrow, underline, style, size = 15, label, disabled }) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label || title}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={8}
      style={[{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, opacity: disabled ? 0.4 : 1 }, style]}
    >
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
          <Press key={k} onPress={() => onChange(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={l} hitSlop={10} style={{ paddingVertical: 4 }}>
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
          <Press key={k} onPress={() => onChange(k)} scaleTo={0.95} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={l} hitSlop={6} style={{ minWidth: 52, height: 32, paddingHorizontal: 12, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (dark ? COLORS.moon : COLORS.night) : 'transparent' }}>
            <Text style={{ fontFamily: on ? FONT.sansSemi : FONT.sansMedium, fontSize: 13.5, color: on ? (dark ? COLORS.night : COLORS.moon) : dark ? '#9AA6B8' : COLORS.slate }}>{l}</Text>
          </Press>
        );
      })}
    </View>
  );
}

// Toggle in the design's style (night when on).
export function Toggle({ value, onChange, label, dark, disabled }) {
  return (
    <Press
      onPress={() => onChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: !!value, disabled: !!disabled }}
      hitSlop={10}
      style={{ width: 44, height: 26, borderRadius: 13, backgroundColor: value ? (dark ? COLORS.apricot : COLORS.night) : dark ? '#3A4560' : '#C5CDD6', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}
    >
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF', marginLeft: value ? 21 : 3 }} />
    </Press>
  );
}

// --- bottom nav: a floating night pill with icons; the active tab sits in a moonlight
// circle that slides between tabs. Screen readers get the tab names.
export const NAV_H = 98; // pill (70) + gap above the home indicator
const NAV_ICONS = { home: 'home', breathe: 'leaf', tides: 'drop', me: 'person' };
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
            <Icon name={NAV_ICONS[k] || 'drop'} size={21} color={on ? COLORS.night : 'rgba(247,241,229,0.72)'} />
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
              <Text style={{ fontFamily: on ? FONT.displaySemi : FONT.light, fontSize: size, lineHeight: Math.ceil(size * 1.25), letterSpacing: -size * 0.03, color: on ? scene.fg : scene.fg2 }}>{l}</Text>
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
  hdRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  help: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingLeft: 6, paddingRight: 13, borderRadius: 20 },
  helpCompact: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  helpDot: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.night, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 },
  nav: { position: 'absolute', left: PAD, right: PAD, height: 70, borderRadius: 35, padding: 6, flexDirection: 'row', backgroundColor: COLORS.night, borderWidth: StyleSheet.hairlineWidth, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  navItem: { flex: 1, height: 58, alignItems: 'center', justifyContent: 'center' },
  navDot: { position: 'absolute', top: 6, backgroundColor: COLORS.moon },
});
