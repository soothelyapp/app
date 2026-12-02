import { useEffect, useRef } from 'react';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { holdMusic } from './BackgroundMusic';

// Demo narration recorded with a text-to-speech voice. Female / male follows the voice
// preference (onboarding, me, or the her / his switch on the reset screen).
const VOICES = {
  female: require('../../assets/voice-female.mp3'),
  male: require('../../assets/voice-male.mp3'),
};

const SKIP = 10;

// Headless player for the reset screen (F20 to F22): play / pause, and seek 10 seconds
// back or forward. The screen draws the controls.
export function useVoicePlayer(voice = 'female', { onFinish, onPlayingChange } = {}) {
  const player = useAudioPlayer(VOICES[voice] || VOICES.female, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const duration = status.duration || 0;
  const cb = useRef({ onFinish, onPlayingChange });
  useEffect(() => {
    cb.current = { onFinish, onPlayingChange };
  });

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);
  useEffect(() => {
    cb.current.onPlayingChange?.(status.playing);
    holdMusic(!!status.playing);
  }, [status.playing]);
  useEffect(() => () => holdMusic(false), []);
  useEffect(() => {
    if (status.didJustFinish) cb.current.onFinish?.();
  }, [status.didJustFinish]);

  const seek = (sec) => player.seekTo(Math.min(Math.max(0, sec), Math.max(0, duration - 0.25)));
  return {
    playing: !!status.playing,
    loaded: !!status.isLoaded,
    current: status.currentTime || 0,
    duration,
    error: status.error,
    toggle: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (status.playing) player.pause();
      else {
        if (duration && status.currentTime >= duration - 0.5) player.seekTo(0);
        player.play();
      }
    },
    skip: (dir) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      seek((status.currentTime || 0) + dir * SKIP);
    },
  };
}
