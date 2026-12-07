import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useDispatch, useGame } from '../app/GameContext';
import { audioUrl, onAudioStored } from '../app/audioStore';
import { currentSong } from '../app/reducer';
import { lineAt } from '../app/format';

type AudioInfo = {
  /** Seconds since the clip start (can pass the clip length during Stage 2). */
  elapsed: number;
  /** The file for the current song could not be loaded from this browser. */
  missingFile: boolean;
};

const AudioCtx = createContext<AudioInfo>({ elapsed: 0, missingFile: false });
export const useAudioInfo = () => useContext(AudioCtx);

/**
 * One <audio> element driven by state: status + cue (restart from clip start).
 * In Stage 1 the clip stops by itself after clipLengthSec.
 */
export function AudioController({ children }: { children: ReactNode }) {
  const state = useGame();
  const dispatch = useDispatch();
  const ref = useRef<HTMLAudioElement>(null);
  const handledCue = useRef<string>('');
  const [url, setUrl] = useState<string | null>(null);
  const [info, setInfo] = useState<AudioInfo>({ elapsed: 0, missingFile: false });

  const song = currentSong(state);
  const round = state.round;
  const blobKey = state.phase === 'playing' ? song?.audio?.blobKey : undefined;
  const status = state.phase === 'playing' ? (round?.music.status ?? 'stopped') : 'stopped';
  const cueKey = `${round?.songId}:${round?.number}:${round?.music.cue}`;
  const clipStart = song?.clipStartSec ?? 0;
  const clipLength = song?.clipLengthSec ?? 30;
  const stage = round?.stage;
  const lyricTimes = song?.lyricTimes;
  const currentLine = round?.lyrics.currentLine ?? 0;

  // A missing file can arrive later (restored from the cloud backup): load it again then.
  const [arrivals, setArrivals] = useState(0);
  useEffect(() => onAudioStored((key) => key === blobKey && setArrivals((n) => n + 1)), [blobKey]);

  // Load the current song's file.
  useEffect(() => {
    let alive = true;
    setInfo({ elapsed: 0, missingFile: false });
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

  // Track progress; stop at the end of the clip during Stage 1.
  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    const onTime = () => {
      const elapsed = Math.max(0, a.currentTime - clipStart);
      setInfo((i) => (Math.abs(i.elapsed - elapsed) < 0.05 ? i : { ...i, elapsed }));
      if (stage === 'guessing' && status === 'playing' && elapsed >= clipLength) dispatch({ type: 'CLIP_ENDED' });
      // Timed lyrics: the highlighted line follows the music while it plays.
      if (stage === 'singing' && status === 'playing' && lyricTimes?.length) {
        const line = lineAt(lyricTimes, a.currentTime);
        if (line !== currentLine) dispatch({ type: 'SET_LINE', line });
      }
    };
    const onEnded = () => dispatch({ type: 'CLIP_ENDED' });
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('ended', onEnded);
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('ended', onEnded);
    };
  }, [clipStart, clipLength, stage, status, lyricTimes, currentLine, dispatch]);

  return (
    <AudioCtx.Provider value={info}>
      <audio ref={ref} preload="auto" hidden />
      {children}
    </AudioCtx.Provider>
  );
}
