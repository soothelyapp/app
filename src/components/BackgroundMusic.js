import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio';

// Original Soothely theme, written to loop without a gap.
const THEME = require('../../assets/music/soothely-theme-loop.mp3');
const VOLUME = 0.35;

// Other players (guided narration) call holdMusic(true) while they play,
// so the theme pauses instead of talking over the voice.
let held = false;
const listeners = new Set();
export function holdMusic(on) {
  if (held === on) return;
  held = on;
  listeners.forEach((fn) => fn(on));
}

export default function BackgroundMusic({ enabled }) {
  const player = useAudioPlayer(THEME);
  const [isHeld, setHeld] = useState(held);
  const [active, setActive] = useState(AppState.currentState !== 'background');

  useEffect(() => {
    listeners.add(setHeld);
    return () => listeners.delete(setHeld);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => setActive(st === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    player.loop = true;
    player.volume = VOLUME; // ignored by iOS Safari, which only allows the hardware buttons
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, [player]);

  const shouldPlay = enabled && !isHeld && active;

  useEffect(() => {
    if (!shouldPlay) {
      player.pause();
      return undefined;
    }
    player.play();
    // Browsers block sound until the user interacts with the page: try again on the first tap.
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const retry = () => { if (!player.playing) player.play(); };
    document.addEventListener('pointerdown', retry, { once: true });
    document.addEventListener('keydown', retry, { once: true });
    return () => {
      document.removeEventListener('pointerdown', retry);
      document.removeEventListener('keydown', retry);
    };
  }, [shouldPlay, player]);

  return null;
}
