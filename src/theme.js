import { createContext, useContext, useMemo, useState } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';

/*
  Design read: a calm companion for people in a hard moment. Quiet, warm, editorial.
  Dials: ENERGY 1 / RHYTHM 2 / MOTION 2.

  Each look = warm paper neutrals + ONE accent + ONE warm secondary (morning / encouragement).
  Red is reserved for crisis support only. Dark variants are "dusk", never pure black,
  so late-night use stays gentle on the eyes.
*/

function build(t) {
  // Semantic tints collapse onto the small palette so screens never drift into a rainbow.
  const accent = { bg: t.accentSoft, fg: t.accent };
  const warm = { bg: t.warmSoft, fg: t.warm };
  const help = { bg: t.dangerSoft, fg: t.danger };
  return { ...t, tints: { lilac: accent, mint: accent, sky: accent, sun: warm, rose: help } };
}

export const PALETTES = {
  lavender: {
    name: 'Lavender', sub: 'Soft and soothing', swatch: ['#D9CCF2', '#6B4FBF'],
    light: build({
      dark: false,
      bg: '#F7F4FA', top: '#EFE9F7', card: '#FFFFFF', cardAlt: '#F0EBF6', line: '#E6E0EE',
      text: '#221A33', secondary: '#635B73', tertiary: '#8E879C', separator: '#E6E0EE',
      accent: '#6B4FBF', accentSoft: '#ECE5F8', onAccent: '#FFFFFF',
      warm: '#B5672F', warmSoft: '#F8EBDF', danger: '#C2413D', dangerSoft: '#F9E6E4',
      hill: '#ECE4F7', hill2: '#E2D7F3', leaf: '#CDBDEB',
    }),
    dark: build({
      dark: true,
      bg: '#26222F', top: '#2F2A3B', card: '#302B3B', cardAlt: '#383246', line: '#3F3850',
      text: '#F1EDF7', secondary: '#BDB5CC', tertiary: '#8F879F', separator: '#3F3850',
      accent: '#BBA6EE', accentSoft: '#3E3654', onAccent: '#1E1830',
      warm: '#EDB07E', warmSoft: '#423629', danger: '#F08A84', dangerSoft: '#4A2E33',
      hill: '#2F2A3B', hill2: '#363046', leaf: '#4F4566',
    }),
  },
  ocean: {
    name: 'Ocean', sub: 'Muted navy and mist', swatch: ['#C9D7E6', '#2B557D'],
    light: build({
      dark: false,
      bg: '#F4F6F8', top: '#E8EEF4', card: '#FFFFFF', cardAlt: '#EBF0F5', line: '#DFE5EC',
      text: '#16202B', secondary: '#56616E', tertiary: '#86909C', separator: '#DFE5EC',
      accent: '#2B557D', accentSoft: '#E1E9F2', onAccent: '#FFFFFF',
      warm: '#A86A34', warmSoft: '#F4EADF', danger: '#BF403B', dangerSoft: '#F8E5E3',
      hill: '#E3EAF2', hill2: '#D6E0EB', leaf: '#B7C8DA',
    }),
    dark: build({
      dark: true,
      bg: '#1D242D', top: '#252E39', card: '#26303B', cardAlt: '#2E3946', line: '#36424F',
      text: '#E9EEF4', secondary: '#AAB5C2', tertiary: '#7D8896', separator: '#36424F',
      accent: '#93B6D8', accentSoft: '#2F3E50', onAccent: '#121A23',
      warm: '#E3AE7C', warmSoft: '#3A3229', danger: '#EE8A84', dangerSoft: '#46303A',
      hill: '#252E39', hill2: '#2C3744', leaf: '#41505F',
    }),
  },
  paper: {
    name: 'Paper & Ink', sub: 'Warm black and white', swatch: ['#EAE5DC', '#1C1B19'],
    light: build({
      dark: false,
      bg: '#F6F3EE', top: '#EFEAE2', card: '#FFFFFF', cardAlt: '#EFEAE2', line: '#E3DDD3',
      text: '#1C1B19', secondary: '#5C5850', tertiary: '#8B867C', separator: '#E3DDD3',
      accent: '#1C1B19', accentSoft: '#EAE5DC', onAccent: '#FAF8F4',
      warm: '#9C5F2C', warmSoft: '#F3E8DC', danger: '#B83D38', dangerSoft: '#F6E4E1',
      hill: '#EDE8E0', hill2: '#E4DED4', leaf: '#CFC7BA',
    }),
    dark: build({
      dark: true,
      bg: '#211F1C', top: '#2A2824', card: '#2B2925', cardAlt: '#34312C', line: '#3D3A34',
      text: '#F2EEE7', secondary: '#B9B3A8', tertiary: '#8A847A', separator: '#3D3A34',
      accent: '#F2EEE7', accentSoft: '#3A3732', onAccent: '#1C1B19',
      warm: '#E2AE7E', warmSoft: '#3D3429', danger: '#EC8983', dangerSoft: '#452F2E',
      hill: '#2A2824', hill2: '#312E29', leaf: '#4A463F',
    }),
  },
  sage: {
    name: 'Sage', sub: 'Earthy and grounding', swatch: ['#CFDDD2', '#3B6A54'],
    light: build({
      dark: false,
      bg: '#F4F6F2', top: '#E9EFE7', card: '#FFFFFF', cardAlt: '#EBF0E9', line: '#DFE6DD',
      text: '#1A241E', secondary: '#58655C', tertiary: '#87928A', separator: '#DFE6DD',
      accent: '#3B6A54', accentSoft: '#E1EBE3', onAccent: '#FFFFFF',
      warm: '#A5672F', warmSoft: '#F4EADD', danger: '#BE413B', dangerSoft: '#F7E5E2',
      hill: '#E4ECE2', hill2: '#D7E3D5', leaf: '#B8CCB9',
    }),
    dark: build({
      dark: true,
      bg: '#1E2420', top: '#262E29', card: '#27302B', cardAlt: '#2F3933', line: '#37423B',
      text: '#EAF0EB', secondary: '#AEBBB1', tertiary: '#808C83', separator: '#37423B',
      accent: '#9CC6AF', accentSoft: '#2F4137', onAccent: '#14201A',
      warm: '#E2AD7B', warmSoft: '#3A3328', danger: '#EC8A84', dangerSoft: '#44302F',
      hill: '#262E29', hill2: '#2D3630', leaf: '#435047',
    }),
  },
};

// Suggested look per gender answer in onboarding (always changeable).
export const GENDER_PALETTE = { female: 'lavender', male: 'ocean', nonbinary: 'sage', none: 'paper' };

export const radius = { xs: 8, sm: 12, md: 16, lg: 20, xl: 28, pill: 999 };

// Compact scale tuned for Android and iPhone widths (360 to 430pt).
export const type = StyleSheet.create({
  hero: { fontSize: 38, fontWeight: '800', letterSpacing: -0.8 },
  largeTitle: { fontSize: 27, fontWeight: '700', letterSpacing: -0.5, lineHeight: 33 },
  title: { fontSize: 21, fontWeight: '700', letterSpacing: -0.3, lineHeight: 27 },
  title3: { fontSize: 18, fontWeight: '700', letterSpacing: -0.2, lineHeight: 23 },
  headline: { fontSize: 15.5, fontWeight: '600', letterSpacing: -0.2, lineHeight: 21 },
  body: { fontSize: 16, letterSpacing: -0.2, lineHeight: 23 },
  callout: { fontSize: 15, letterSpacing: -0.15, lineHeight: 21 },
  subhead: { fontSize: 14, letterSpacing: -0.1, lineHeight: 19 },
  footnote: { fontSize: 12.5, letterSpacing: 0, lineHeight: 17 },
  caption: { fontSize: 11.5, lineHeight: 15 },
});

// One elevation level, used only for things that sit above the page (tab bar, raised CTA).
export const shadow = (c) =>
  Platform.select({
    ios: { shadowColor: '#000', shadowOpacity: c.dark ? 0.3 : 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
    default: { elevation: c.dark ? 0 : 3, shadowColor: '#000' },
  });

const ThemeCtx = createContext(null);

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [mode, setMode] = useState('light'); // 'light' | 'dark' | 'system'
  const [palette, setPalette] = useState('lavender');
  const value = useMemo(() => {
    const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
    const p = PALETTES[palette];
    const c = isDark ? p.dark : p.light;
    return {
      c: { ...c, gradient: [c.top, c.bg, c.bg], splash: [c.top, c.bg, c.bg] },
      mode, setMode, palette, setPalette,
    };
  }, [mode, system, palette]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);
