import { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Press from './Press';
import Turtle from './Turtle';
import { holdMusic } from './BackgroundMusic';
import { type, useTheme } from '../theme';

// Demo narration recorded with a text-to-speech voice. Female / male follows the
// voice preference chosen in onboarding.
const VOICES = {
  female: require('../../assets/voice-female.mp3'),
  male: require('../../assets/voice-male.mp3'),
};

const SKIP = 10;
const fmt = (s) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export default function VoicePlayer({ voice = 'female', onFinish, onPlayingChange }) {
  const { c } = useTheme();
  const player = useAudioPlayer(VOICES[voice] || VOICES.female, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const duration = status.duration || 0;
  // Gesture handlers are created once, so they read live values through refs.
  const durRef = useRef(0);
  durRef.current = duration;

  // Scrubber
  const [trackW, setTrackW] = useState(1);
  const trackView = useRef(null);
  const [drag, setDrag] = useState(null); // seconds while dragging, else null
  const dragRef = useRef(null);
  const trackRef = useRef({ x: 0, w: 1 });

  // Double-tap feedback
  const [flash, setFlash] = useState(null); // 'back' | 'fwd'
  const flashA = useRef(new Animated.Value(0)).current;
  const lastTap = useRef({ t: 0, side: null });

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);
  useEffect(() => {
    onPlayingChange?.(status.playing);
    holdMusic(!!status.playing);
  }, [status.playing]);
  useEffect(() => () => holdMusic(false), []);
  useEffect(() => { if (status.didJustFinish) onFinish?.(); }, [status.didJustFinish]);

  const seek = (sec) => {
    const to = Math.min(Math.max(0, sec), Math.max(0, durRef.current - 0.25));
    player.seekTo(to);
  };
  const skip = (dir) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    seek((status.currentTime || 0) + dir * SKIP);
    setFlash(dir > 0 ? 'fwd' : 'back');
    flashA.setValue(1);
    Animated.timing(flashA, { toValue: 0, duration: 650, delay: 150, useNativeDriver: true }).start();
  };
  const toggle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (status.playing) player.pause();
    else {
      if (duration && status.currentTime >= duration - 0.5) player.seekTo(0);
      player.play();
    }
  };

  // Double-tap on the left or right half of the artwork skips 10s; single tap does nothing,
  // so a stray touch never interrupts the session.
  const onArtTap = (e, width) => {
    const side = e.nativeEvent.locationX < width / 2 ? 'back' : 'fwd';
    const now = Date.now();
    if (now - lastTap.current.t < 300 && lastTap.current.side === side) {
      skip(side === 'fwd' ? 1 : -1);
      lastTap.current = { t: 0, side: null };
    } else {
      lastTap.current = { t: now, side };
    }
  };
  const [artW, setArtW] = useState(1);

  const posFromX = (pageX) => {
    const { x, w } = trackRef.current;
    const ratio = Math.min(1, Math.max(0, (pageX - x) / w));
    return ratio * durRef.current;
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        // Re-measure on touch so scrolling or layout shifts never offset the scrubber.
        trackView.current?.measureInWindow?.((x, y, w) => { if (w) trackRef.current = { x, w }; });
        const s = posFromX(e.nativeEvent.pageX);
        dragRef.current = s;
        setDrag(s);
      },
      onPanResponderMove: (e) => {
        const s = posFromX(e.nativeEvent.pageX);
        dragRef.current = s;
        setDrag(s);
      },
      onPanResponderRelease: () => {
        if (dragRef.current != null) seek(dragRef.current);
        Haptics.selectionAsync();
        dragRef.current = null;
        setDrag(null);
      },
    }),
  ).current;

  const shown = drag ?? status.currentTime ?? 0;
  const pct = duration ? Math.min(1, shown / duration) : 0;

  return (
    <View style={{ alignSelf: 'stretch', alignItems: 'center' }}>
      <Pressable
        onLayout={(e) => setArtW(e.nativeEvent.layout.width)}
        onPress={(e) => onArtTap(e, artW)}
        accessibilityHint="Double tap the left side to go back 10 seconds, the right side to skip ahead 10 seconds"
        style={[styles.art, { backgroundColor: c.accentSoft }]}
      >
        <Turtle size={150} animate={status.playing} />
        {flash ? (
          <Animated.View pointerEvents="none" style={[styles.flash, flash === 'fwd' ? { right: 14 } : { left: 14 }, { opacity: flashA, backgroundColor: c.card }]}>
            <Ionicons name={flash === 'fwd' ? 'play-forward' : 'play-back'} size={14} color={c.text} />
            <Text style={[type.footnote, { color: c.text, fontWeight: '600' }]}>{flash === 'fwd' ? '+10s' : '-10s'}</Text>
          </Animated.View>
        ) : null}
      </Pressable>
      <Text style={[type.caption, { color: c.tertiary, marginTop: 8 }]}>Double tap either side to skip 10 seconds</Text>

      <View
        style={styles.trackHit}
        ref={trackView}
        onLayout={(e) => {
          setTrackW(e.nativeEvent.layout.width);
          trackView.current?.measureInWindow?.((x, y, w) => { if (w) trackRef.current = { x, w }; });
        }}
        {...pan.panHandlers}
        accessibilityRole="adjustable"
        accessibilityLabel="Playback position"
        accessibilityValue={{ min: 0, max: Math.round(duration), now: Math.round(shown) }}
      >
        <View style={[styles.track, { backgroundColor: c.line }]}>
          <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: c.accent }]} />
        </View>
        <View style={[styles.knob, { left: pct * trackW - (drag != null ? 10 : 8), width: drag != null ? 20 : 16, height: drag != null ? 20 : 16, borderRadius: 10, backgroundColor: c.accent, borderColor: c.card }]} />
      </View>
      <View style={styles.times}>
        <Text style={[type.caption, { color: c.secondary, fontVariant: ['tabular-nums'] }]}>{fmt(shown)}</Text>
        <Text style={[type.caption, { color: c.secondary, fontVariant: ['tabular-nums'] }]}>{status.isLoaded ? fmt(duration) : 'Loading'}</Text>
      </View>

      <View style={styles.controls}>
        <Press haptic={false} scaleTo={0.88} onPress={() => skip(-1)} accessibilityLabel="Back 10 seconds" style={styles.side}>
          <Ionicons name="play-back" size={22} color={c.text} />
          <Text style={[type.caption, { color: c.secondary }]}>10</Text>
        </Press>
        <Press
          scaleTo={0.92}
          onPress={toggle}
          disabled={!status.isLoaded}
          accessibilityLabel={status.playing ? 'Pause' : 'Play'}
          style={[styles.play, { backgroundColor: c.accent, opacity: status.isLoaded ? 1 : 0.5 }]}
        >
          <Ionicons name={status.playing ? 'pause' : 'play'} size={30} color={c.onAccent} style={!status.playing && { marginLeft: 3 }} />
        </Press>
        <Press haptic={false} scaleTo={0.88} onPress={() => skip(1)} accessibilityLabel="Forward 10 seconds" style={styles.side}>
          <Ionicons name="play-forward" size={22} color={c.text} />
          <Text style={[type.caption, { color: c.secondary }]}>10</Text>
        </Press>
      </View>
      {status.error ? <Text style={[type.footnote, { color: c.danger, marginTop: 8 }]}>Audio could not play: {status.error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  art: { width: '100%', height: 200, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  flash: { position: 'absolute', top: 14, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 28, borderRadius: 14 },
  trackHit: { alignSelf: 'stretch', height: 36, justifyContent: 'center', marginTop: 18 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4 },
  knob: { position: 'absolute', borderWidth: 3 },
  times: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 40, marginTop: 12 },
  side: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  play: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
});
