import { createContext, useContext, useMemo, useState } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';

/*
  v1.1 "the water inside". Every screen is a sky over a sea; the sea shows the feeling.
  Night is the only designed look. Dark mode = night, light mode = mist.
  Lighthouse red (#C8423A) is for Support only.
*/

export const COLORS = {
  night: '#161E33',
  dusk: '#26243F',
  moon: '#F7F1E5',
  mist: '#E6E9EC',
  fog: '#CDD5DD',
  slate: '#5B6676',
  apricot: '#FEA77A',
  ember: '#E4824F',
  beacon: '#C8423A',
};

// Fonts (loaded in App.js). Funnel Display for headlines and anything Soothe says, lowercase.
// Funnel Sans for body, buttons and labels.
export const FONT = {
  light: 'FunnelDisplay_300Light',
  display: 'FunnelDisplay_400Regular',
  displayMedium: 'FunnelDisplay_500Medium',
  displaySemi: 'FunnelDisplay_600SemiBold',
  bold: 'FunnelDisplay_700Bold',
  sans: 'FunnelSans_400Regular',
  sansMedium: 'FunnelSans_500Medium',
  sansSemi: 'FunnelSans_600SemiBold',
  sansBold: 'FunnelSans_700Bold',
};

// Scenes from the design (SC in brand/app-v1.1/index.html).
// sky: gradient stops, sea: [back, middle, front] layers, fg / fg2: text colours on it.
export const SCENES = {
  night: { sky: ['#0B1220', '#16213A', '#1E2B48'], loc: [0, 0.7, 1], sky0: '#161E33', sea: ['#1B2742', '#141B30', '#0E1424'], fg: '#F7F1E5', fg2: '#9AA6B8', dark: true },
  dusk: { sky: ['#26243F', '#4E4466', '#9A7A8C', '#E2A889'], loc: [0, 0.38, 0.7, 1], sky0: '#26243F', sea: ['#3A3656', '#232845', '#141B30'], fg: '#F7F1E5', fg2: '#C4BBCB', dark: true },
  dawn: { sky: ['#F6E3D6', '#F5D0B5', '#FEA77A'], loc: [0, 0.6, 1], sky0: '#F6E3D6', sea: ['#EBA683', '#DE916F', '#C97C5D'], fg: '#161E33', fg2: '#6A5348', dark: false },
  mist: { sky: ['#EEF0F2', '#E3E7EB'], loc: [0, 1], sky0: '#E6E9EC', sea: ['#D3DAE1', '#BFC8D2', '#AEB8C4'], fg: '#161E33', fg2: '#5B6676', dark: false },
  deep: { sky: ['#0B1220', '#121A2E'], loc: [0, 1], sky0: '#0B1220', sea: ['#1A2440', '#121A30', '#0A101E'], fg: '#F7F1E5', fg2: '#9AA6B8', dark: true },
  // Light-mode twins of the dark scenes: the same sea by day.
  day: { sky: ['#EEF2F7', '#E2E9F1', '#D7E1EC'], loc: [0, 0.7, 1], sky0: '#EEF2F7', sea: ['#C6D3E1', '#AFC0D3', '#9AAEC5'], fg: '#161E33', fg2: '#56627A', dark: false },
  glow: { sky: ['#F4ECEF', '#EEDCE2', '#F2CDB9'], loc: [0, 0.6, 1], sky0: '#F4ECEF', sea: ['#DCC6D0', '#CBB0BE', '#B99AAB'], fg: '#161E33', fg2: '#6B5563', dark: false },
};

// Which scene each one becomes in the other mode. Feeling seas keep their colours.
const LIGHT_OF = { night: 'day', dusk: 'glow', deep: 'day' };
const DARK_OF = { mist: 'night', dawn: 'dusk', day: 'night', glow: 'dusk' };

// Scenes for the current theme (Light / Dark / Auto in me). Same keys as SCENES,
// so a screen asks for "night" and gets the night sea in dark mode, the day sea in light.
export function useScenes() {
  const { c } = useTheme();
  return useMemo(() => {
    const map = c.dark ? DARK_OF : LIGHT_OF;
    return Object.fromEntries(Object.keys(SCENES).map((k) => [k, SCENES[map[k] || k]]));
  }, [c.dark]);
}

// Feeling seas (FEELS in the design). Keys match content.js FEELINGS.
// band: a deeper shade for the soothe me band where the sea is too light for small
// moonlight text (WCAG AA 4.5:1). Falls back to sea.
export const FEELS = {
  anxious: { sky: ['#F7DCC6', '#F0BE9C'], sea: '#E39B74', amp: 20, freq: 2.6, speed: 2.4, lite: false, title: 'settling anxious thoughts' },
  sad: { sky: ['#C9D3E2', '#9EAECA'], sea: '#6F86A6', band: '#596B85', amp: 7, freq: 1.2, speed: 0.7, lite: true, title: 'sitting gently with sadness' },
  lonely: { sky: ['#DCD5E8', '#B6A9CF'], sea: '#8E7FB0', band: '#72668D', amp: 9, freq: 1.5, speed: 0.9, lite: true, title: 'you are not alone out here' },
  angry: { sky: ['#EDC6BC', '#D9998D'], sea: '#B4675F', band: '#90524C', amp: 22, freq: 3.2, speed: 2.8, lite: true, title: 'letting the heat cool' },
  overwhelmed: { sky: ['#C2C8D3', '#8E98AA'], sea: '#46526A', amp: 28, freq: 1.9, speed: 1.8, lite: true, title: 'one wave at a time' },
};

export function shade(h, p) {
  const n = parseInt(h.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = p < 0 ? 0 : 255, a = Math.abs(p);
  r = Math.round((t - r) * a + r); g = Math.round((t - g) * a + g); b = Math.round((t - b) * a + b);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function feelScene(key) {
  const f = FEELS[key] || FEELS.anxious;
  return { sky: f.sky, loc: [0, 1], sky0: f.sky[0], sea: [shade(f.sea, 0.12), f.sea, shade(f.sea, -0.18)], fg: '#161E33', fg2: 'rgba(18,24,38,0.85)', dark: false };
}

// Semantic tokens for screens that are not drawn in v1.1 (forms, reading, account).
function build(t) {
  const accent = { bg: t.accentSoft, fg: t.accent };
  const warm = { bg: t.warmSoft, fg: t.warm };
  const help = { bg: t.dangerSoft, fg: t.danger };
  return { ...t, tints: { lilac: accent, mint: accent, sky: accent, sun: warm, rose: help } };
}

const NIGHT = {
  name: 'Night', sub: 'The default', swatch: ['#1E2B48', '#FEA77A'],
  // light mode = the mist scene
  light: build({
    dark: false, scene: 'mist',
    bg: '#E6E9EC', top: '#EEF0F2', card: '#EEF1F4', cardAlt: '#DDE2E7', line: '#CDD5DD',
    text: '#161E33', secondary: '#5B6676', tertiary: '#7F8A99', separator: '#D3DAE1',
    accent: '#161E33', accentSoft: '#D3DAE1', onAccent: '#F7F1E5',
    warm: '#B4602E', warmSoft: '#F3E1D5', danger: '#C8423A', dangerSoft: '#F2DEDB',
    group: '#FFFFFF', // settings cards
    hill: '#D3DAE1', hill2: '#BFC8D2', leaf: '#AEB8C4',
  }),
  // dark mode = the night scene
  dark: build({
    dark: true, scene: 'night',
    bg: '#161E33', top: '#0B1220', card: '#1B2742', cardAlt: '#222E4C', line: '#2A3554',
    text: '#F7F1E5', secondary: '#9AA6B8', tertiary: '#76839A', separator: '#263150',
    accent: '#FEA77A', accentSoft: '#3A3442', onAccent: '#161E33',
    warm: '#FEA77A', warmSoft: '#3A3442', danger: '#E8776F', dangerSoft: '#3A2430',
    group: '#26324F', // solid, so the stars behind don't show through
    hill: '#1B2742', hill2: '#141B30', leaf: '#0E1424',
  }),
};

// Only night is designed for v1.1. Saved palettes from older versions (lavender, ocean,
// paper, sage) still load and show night; the picker is hidden until the others exist.
export const PALETTES = { night: NIGHT };
export const GENDER_PALETTE = { female: 'night', male: 'night', nonbinary: 'night', none: 'night' };

export const radius = { xs: 8, sm: 12, md: 16, lg: 20, xl: 28, pill: 999 };

// Type scale. Display styles are Funnel Display (lowercase headlines), the rest Funnel Sans.
// Funnel Display's TTF metrics are 1.25em (hhea) / 1.275em (win); Android clips glyphs
// that overflow lineHeight, so display styles need ~1.25–1.27× room for bold descenders.
export const type = StyleSheet.create({
  hero: { fontFamily: FONT.light, fontSize: 44, lineHeight: 56, letterSpacing: -2 },
  largeTitle: { fontFamily: FONT.light, fontSize: 32, lineHeight: 41, letterSpacing: -1.1 },
  title: { fontFamily: FONT.display, fontSize: 24, lineHeight: 31, letterSpacing: -0.7 },
  title3: { fontFamily: FONT.display, fontSize: 19, lineHeight: 24, letterSpacing: -0.3 },
  headline: { fontFamily: FONT.sansSemi, fontSize: 15.5, letterSpacing: -0.1, lineHeight: 21 },
  body: { fontFamily: FONT.sans, fontSize: 16, letterSpacing: -0.1, lineHeight: 23 },
  callout: { fontFamily: FONT.sans, fontSize: 15, letterSpacing: -0.1, lineHeight: 21 },
  subhead: { fontFamily: FONT.sans, fontSize: 14, lineHeight: 19 },
  footnote: { fontFamily: FONT.sans, fontSize: 12.5, lineHeight: 17 },
  caption: { fontFamily: FONT.sans, fontSize: 11.5, lineHeight: 15 },
  // v1.1 poster styles
  d1: { fontFamily: FONT.light, fontSize: 44, lineHeight: 56, letterSpacing: -2 },
  d2: { fontFamily: FONT.light, fontSize: 32, lineHeight: 41, letterSpacing: -1.1 },
});

export const shadow = (c) =>
  Platform.select({
    ios: { shadowColor: '#000', shadowOpacity: c.dark ? 0.3 : 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
    default: { elevation: 0, shadowColor: '#000' },
  });

const ThemeCtx = createContext(null);

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [mode, setMode] = useState('system'); // 'light' | 'dark' | 'system' ("auto")
  const [palette, setPalette] = useState('night');
  const value = useMemo(() => {
    const isDark = mode === 'system' ? system !== 'light' : mode === 'dark';
    const p = PALETTES[palette] || NIGHT;
    const c = isDark ? p.dark : p.light;
    return {
      c: { ...c, gradient: [c.top, c.bg, c.bg], splash: [c.top, c.bg, c.bg] },
      mode, setMode, palette, setPalette,
    };
  }, [mode, system, palette]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);
