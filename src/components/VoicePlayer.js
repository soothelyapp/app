import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { holdMusic } from './BackgroundMusic';
import { API_URL } from '../api';
import { useContent } from '../live';

// Demo narration recorded with a text-to-speech voice: plays for any reset whose real track
// isn't published yet, and whenever the real one can't be reached.
const DEMO = {
  female: require('../../assets/voice-female.mp3'),
  male: require('../../assets/voice-male.mp3'),
};

const SKIP = 10;

/*
  Where each reset's narration comes from (F20–F22). The admin uploads tracks to Cloudflare R2
  and publishes them; GET /v1/content lists them. For one reset and voice:
  1. a copy saved on the phone   → plays offline
  2. a published track not saved → downloaded once first, then played from disk (streams on web or if saving fails)
  3. the bundled demo narration  → no track published, static mode, or whenever the real track can't play
  Saved files are named by track version, so a replaced track is downloaded again.
*/

const dir = Platform.OS === 'web' ? null : new Directory(Paths.document, 'narration');
const fileName = (t) => `${t.feeling}-${t.voice}-${t.version}.${t.format === 'm4a' ? 'm4a' : 'mp3'}`;
const remoteUri = (t) => `${API_URL}/v1/audio/${t.feeling}/${t.voice}?v=${t.version}`;
const downloads = new Map();

function savedFile(t) {
  if (!dir) return null;
  try {
    const f = new File(dir, fileName(t));
    return f.exists ? f : null;
  } catch {
    return null;
  }
}

// Downloads to a .part file first: on Android a failed download can leave half a file behind.
// Shares in-flight downloads by filename and returns the saved File, or null on failure.
function downloadTrack(t) {
  if (!dir) return Promise.resolve(null);
  const name = fileName(t);
  if (downloads.has(name)) return downloads.get(name);
  const task = (async () => {
    const part = new File(dir, `${name}.part`);
    try {
      const existing = savedFile(t);
      if (existing) return existing;
      dir.create({ intermediates: true, idempotent: true });
      if (part.exists) part.delete();
      await File.downloadFileAsync(remoteUri(t), part);
      const dest = new File(dir, name);
      await part.move(dest, { overwrite: true });
      // Older versions of this reset and voice are no longer needed.
      try {
        for (const f of dir.list()) {
          if (f instanceof File && f.name.startsWith(`${t.feeling}-${t.voice}-`) && f.name !== name) f.delete();
        }
      } catch {
        // Cleanup failure shouldn't discard a valid download.
      }
      return dest;
    } catch {
      try {
        if (part.exists) part.delete();
      } catch {}
      return null;
    } finally {
      downloads.delete(name);
    }
  })();
  downloads.set(name, task);
  return task;
}

/** The source to play, whether it is the demo narration, and its backing file if saved locally. */
function useNarration(feeling, voice, fellBack) {
  const { audio } = useContent();
  const track = feeling ? audio.find((t) => t.feeling === feeling && t.voice === voice) : null;
  const trackKey = track ? `${track.feeling}:${track.voice}:${track.version}:${track.format || ''}` : null;
  // { key, file } once a download attempt finishes for trackKey (file is null if saving failed).
  const [download, setDownload] = useState(null);

  const saved = useMemo(() => {
    if (!track || fellBack) return null;
    const onDisk = savedFile(track);
    if (onDisk) return onDisk;
    return download?.key === trackKey ? download.file : null;
    // The track object is replaced whenever content refreshes; trackKey captures what identifies the file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackKey, fellBack, download]);

  const needsDownload = !!track && !!dir && !fellBack && !saved && download?.key !== trackKey;

  useEffect(() => {
    if (!needsDownload || !track) return undefined;
    let cancelled = false;
    downloadTrack(track).then((file) => {
      if (!cancelled) setDownload({ key: trackKey, file });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsDownload, trackKey]);

  return useMemo(() => {
    if (fellBack || !track) {
      return { source: DEMO[voice] || DEMO.female, demo: true, kind: 'demo', file: null };
    }
    if (saved) {
      return { source: { uri: saved.uri }, demo: false, kind: 'saved', file: saved };
    }
    if (dir && download?.key !== trackKey) {
      // Wait for the one-time download instead of streaming and downloading at the same time.
      return { source: null, demo: false, kind: 'loading', file: null };
    }
    // Web (no filesystem) or download failed: stream the remote URL.
    return { source: { uri: remoteUri(track) }, demo: false, kind: 'remote', file: null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fellBack, voice, trackKey, saved, download]);
}

// Headless player for the reset screen (F20 to F22): play / pause, and seek 10 seconds
// back or forward. The screen draws the controls.
export function useVoicePlayer(voice = 'female', { feeling, onFinish, onPlayingChange } = {}) {
  const v = voice === 'male' ? 'male' : 'female';
  const [fellBack, setFellBack] = useState(false);
  const { source, demo, kind, file } = useNarration(feeling, v, fellBack);
  const player = useAudioPlayer(source, { updateInterval: 250 });
  const rawStatus = useAudioPlayerStatus(player);
  // Ignore stale events from a previous player instance while a source change settles.
  const status = rawStatus?.id === player.id ? rawStatus : player.currentStatus;
  const duration = status.duration || 0;
  const lockedTo = useRef(null); // id of the player that already has lock-screen controls
  const cb = useRef({ onFinish, onPlayingChange });
  useEffect(() => {
    cb.current = { onFinish, onPlayingChange };
  });

  // Fall back to the bundled demo once per mount if loading or playing the real track fails.
  useEffect(() => {
    if (!source || kind === 'demo' || fellBack) return undefined;
    let cancelled = false;
    const handleFailure = () => {
      if (cancelled) return;
      cancelled = true;
      if (kind === 'saved' && file) {
        // A saved copy that failed to play may be corrupt; remove it so a future visit downloads a clean copy.
        try {
          if (file.exists) file.delete();
        } catch {}
      }
      setFellBack(true);
    };
    const sub = player.addListener('playbackStatusUpdate', (s) => {
      if (s?.error) handleFailure();
    });
    if (player.currentStatus?.error) Promise.resolve().then(handleFailure);
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [player, source, kind, file, fellBack]);

  // Only a reset may keep playing in the background; turn it back off on unmount so theme music cannot.
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => {});
    return () => {
      setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'doNotMix' }).catch(() => {});
    };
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
    loaded: !!source && !!status.isLoaded,
    current: status.currentTime || 0,
    duration,
    error: kind === 'demo' ? status.error : null,
    demo,
    toggle: () => {
      if (!source) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (status.playing) player.pause();
      else {
        if (duration && status.currentTime >= duration - 0.5) player.seekTo(0);
        // Set up lock-screen controls inside the tap handler because Android only allows starting
        // this service while the app is in the foreground. The title stays neutral because other
        // people can see a lock screen, so it never names the feeling. Once per player is enough.
        if (Platform.OS !== 'web' && lockedTo.current !== player.id) {
          try {
            player.setActiveForLockScreen(
              true,
              { title: 'Your reset', artist: 'Soothely' },
              { showSeekForward: true, showSeekBackward: true, seekForwardIntervalSeconds: SKIP, seekBackwardIntervalSeconds: SKIP }
            );
            lockedTo.current = player.id;
          } catch {}
        }
        player.play();
      }
    },
    skip: (dir) => {
      if (!source || !status.isLoaded) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      seek((status.currentTime || 0) + dir * SKIP);
    },
  };
}
