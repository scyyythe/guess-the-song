import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useDispatch, useGame } from '../app/GameContext';
import { audioUrl, onAudioStored } from '../app/audioStore';
import { currentSong } from '../app/reducer';
import { lineAt } from '../app/format';

type AudioInfo = {
  /** Seconds since the start point (clip start). */
  elapsed: number;
  /** Length of the current song's track in seconds (0 until known). */
  duration: number;
  /** The file for the current song could not be loaded from this browser. */
  missingFile: boolean;
  /** The song has a vocal version that can play in Stage 2. */
  hasVocal: boolean;
  /** The room is hearing the vocal version right now (lyrics shown while singing). */
  vocalsOn: boolean;
  /** The current lyric line is a blank: the music is silent until the next shown line. */
  blankSilent: boolean;
};

const AudioCtx = createContext<AudioInfo>({ elapsed: 0, duration: 0, missingFile: false, hasVocal: false, vocalsOn: false, blankSilent: false });
export const useAudioInfo = () => useContext(AudioCtx);

/** Seconds the back / forward buttons move the song. */
export const SEEK_STEP = 5;
const seekListeners = new Set<(delta: number) => void>();
/** Move the playing (or paused) song back (negative) or forward by some seconds. */
export function seekMusic(delta: number): void {
  seekListeners.forEach((f) => f(delta));
}

/**
 * The karaoke track: one <audio> element driven by state, status + cue (restart from the start point).
 * It plays the whole song from the start point to the end, in both stages.
 *
 * The vocal version: a second <audio> element that, in Stage 2, plays in step with the karaoke
 * track (shifted by the song's vocal offset). Only one of the two is heard: the vocal version while
 * the lyrics are shown, the karaoke track once the host hides them. Both keep running, so the
 * switch is instant and lands on the same beat.
 *
 * Blank lines: while singing, when the current line is hidden (shown as blanks), both tracks are
 * muted but keep running, so the music comes back on the beat when the next shown line starts.
 */
export function AudioController({ children }: { children: ReactNode }) {
  const state = useGame();
  const dispatch = useDispatch();
  const ref = useRef<HTMLAudioElement>(null);
  const vocalRef = useRef<HTMLAudioElement>(null);
  const [vocalUrl, setVocalUrl] = useState<string | null>(null);
  const [vocalsOn, setVocalsOn] = useState(false);
  const handledCue = useRef<string>('');
  const [url, setUrl] = useState<string | null>(null);
  const [info, setInfo] = useState<{ elapsed: number; duration: number; missingFile: boolean }>({ elapsed: 0, duration: 0, missingFile: false });

  const song = currentSong(state);
  const round = state.round;
  const blobKey = state.phase === 'playing' ? song?.audio?.blobKey : undefined;
  const status = state.phase === 'playing' ? (round?.music.status ?? 'stopped') : 'stopped';
  const cueKey = `${round?.songId}:${round?.number}:${round?.music.cue}`;
  const clipStart = song?.clipStartSec ?? 0;
  const stage = round?.stage;
  const lyricTimes = song?.lyricTimes;
  const currentLine = round?.lyrics.currentLine ?? 0;
  const vocalKey = blobKey ? song?.vocal?.blobKey : undefined;
  const vocalOffset = song?.vocalOffsetSec ?? 0;
  const lyricsVisible = round?.lyrics.panelVisible ?? true;
  const blank =
    stage === 'singing' &&
    lyricsVisible &&
    (song?.lyrics.length ?? 0) > 0 &&
    (round?.lyrics.hiddenLines.includes(currentLine) ?? false);

  // A missing file can arrive later (restored from the cloud backup): load it again then.
  const [arrivals, setArrivals] = useState(0);
  useEffect(() => onAudioStored((key) => (key === blobKey || key === vocalKey) && setArrivals((n) => n + 1)), [blobKey, vocalKey]);

  // Load the vocal version, if the song has one.
  useEffect(() => {
    let alive = true;
    if (!vocalKey) {
      setVocalUrl(null);
      return;
    }
    audioUrl(vocalKey)
      .then((u) => alive && setVocalUrl(u))
      .catch(() => alive && setVocalUrl(null));
    return () => {
      alive = false;
    };
  }, [vocalKey, arrivals]);

  useEffect(() => {
    const v = vocalRef.current;
    if (!v) return;
    v.pause();
    if (vocalUrl) v.src = vocalUrl;
    else v.removeAttribute('src');
  }, [vocalUrl]);

  // Keep the vocal version in step with the karaoke track and pick which one the room hears.
  const syncedOffset = useRef(vocalOffset);
  useEffect(() => {
    const a = ref.current;
    const v = vocalRef.current;
    if (!a || !v) return;
    // A new vocal sync (edited while the song plays) moves the vocals at once, even by a little.
    let force = syncedOffset.current !== vocalOffset;
    syncedOffset.current = vocalOffset;
    const sync = () => {
      const target = a.currentTime - vocalOffset;
      const usable =
        Boolean(vocalUrl) &&
        stage === 'singing' &&
        !a.paused &&
        target >= 0 &&
        !(v.duration && target >= v.duration);
      let vocals = false;
      if (!usable) {
        if (!v.paused) v.pause();
      } else {
        if (force || Math.abs(v.currentTime - target) > 0.3) v.currentTime = target;
        force = false;
        if (v.paused) v.play().catch(() => {});
        vocals = lyricsVisible && v.readyState >= 3 && !v.paused;
      }
      // A blank line silences both tracks; otherwise exactly one is heard.
      a.muted = blank || vocals;
      v.muted = blank || !vocals;
      setVocalsOn(vocals && !blank);
    };
    sync();
    const events = ['timeupdate', 'play', 'pause', 'seeked'] as const;
    events.forEach((e) => a.addEventListener(e, sync));
    v.addEventListener('playing', sync);
    v.addEventListener('canplay', sync);
    return () => {
      events.forEach((e) => a.removeEventListener(e, sync));
      v.removeEventListener('playing', sync);
      v.removeEventListener('canplay', sync);
    };
  }, [vocalUrl, vocalOffset, stage, status, lyricsVisible, blank, url]);

  // Load the current song's file.
  useEffect(() => {
    let alive = true;
    setInfo({ elapsed: 0, duration: 0, missingFile: false });
    if (!blobKey) {
      setUrl(null);
      return;
    }
    audioUrl(blobKey)
      .then((u) => {
        if (!alive) return;
        setUrl(u);
        if (!u) setInfo((i) => ({ ...i, missingFile: true }));
      })
      .catch(() => alive && setInfo((i) => ({ ...i, missingFile: true })));
    return () => {
      alive = false;
    };
  }, [blobKey, arrivals]);

  // Apply status / cue to the element.
  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    if (!url) {
      a.pause();
      return;
    }
    if (a.getAttribute('src') !== url) {
      a.src = url;
      handledCue.current = '';
    }
    const seekToStart = () => {
      a.currentTime = clipStart;
      setInfo((i) => ({ ...i, elapsed: 0 }));
    };
    const whenReady = (fn: () => void) =>
      a.readyState >= 1 ? fn() : a.addEventListener('loadedmetadata', fn, { once: true });

    if (status === 'playing') {
      if (handledCue.current !== cueKey) {
        handledCue.current = cueKey;
        whenReady(() => {
          seekToStart();
          a.play().catch(() => dispatch({ type: 'PAUSE' }));
        });
      } else {
        a.play().catch(() => dispatch({ type: 'PAUSE' }));
      }
    } else if (status === 'paused') {
      a.pause();
    } else {
      a.pause();
      whenReady(seekToStart);
    }
  }, [url, status, cueKey, clipStart, dispatch]);

  // Back / forward: move the song; timed lyrics jump to the line at the new point.
  useEffect(() => {
    const onSeek = (delta: number) => {
      const a = ref.current;
      if (!a || !url || status === 'stopped' || a.readyState < 1) return;
      const end = Number.isFinite(a.duration) ? Math.max(0, a.duration - 0.5) : Infinity;
      a.currentTime = Math.max(0, Math.min(end, a.currentTime + delta));
      setInfo((i) => ({ ...i, elapsed: Math.max(0, a.currentTime - clipStart) }));
      if (stage === 'singing' && lyricTimes?.length) dispatch({ type: 'SET_LINE', line: lineAt(lyricTimes, a.currentTime) });
    };
    seekListeners.add(onSeek);
    return () => {
      seekListeners.delete(onSeek);
    };
  }, [url, status, clipStart, stage, lyricTimes, dispatch]);

  // Track progress; the song plays through to its end.
  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    const onTime = () => {
      const elapsed = Math.max(0, a.currentTime - clipStart);
      setInfo((i) => (Math.abs(i.elapsed - elapsed) < 0.05 ? i : { ...i, elapsed }));
      // Timed lyrics: the highlighted line follows the music while it plays.
      if (stage === 'singing' && status === 'playing' && lyricTimes?.length) {
        const line = lineAt(lyricTimes, a.currentTime);
        if (line !== currentLine) dispatch({ type: 'SET_LINE', line });
      }
    };
    const onEnded = () => dispatch({ type: 'CLIP_ENDED' });
    const onMeta = () => {
      const duration = Number.isFinite(a.duration) ? a.duration : 0;
      setInfo((i) => (i.duration === duration ? i : { ...i, duration }));
    };
    onMeta();
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('durationchange', onMeta);
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('ended', onEnded);
    // timeupdate fires only about 4 times a second: check more often so lines (and blanks) start on time.
    const tick = stage === 'singing' && status === 'playing' && lyricTimes?.length ? window.setInterval(onTime, 40) : 0;
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('ended', onEnded);
      a.removeEventListener('loadedmetadata', onMeta);
      a.removeEventListener('durationchange', onMeta);
      window.clearInterval(tick);
    };
  }, [clipStart, stage, status, lyricTimes, currentLine, dispatch, url]);

  return (
    <AudioCtx.Provider value={{ ...info, hasVocal: Boolean(vocalUrl), vocalsOn, blankSilent: blank && status === 'playing' && Boolean(url) }}>
      <audio ref={ref} preload="auto" hidden />
      <audio ref={vocalRef} preload="auto" hidden />
      {children}
    </AudioCtx.Provider>
  );
}
