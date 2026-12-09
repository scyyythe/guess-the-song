import { useEffect, useRef, useState } from 'react';
import { audioUrl } from '../app/audioStore';
import { formatTime, lineAt, shiftTimes } from '../app/format';
import { Icon } from './Icon';
import './LyricsTimer.css';

export type TimerSource = {
  fileName: string;
  /** A file picked in the form but not saved yet. */
  file?: File;
  /** A saved file in IndexedDB. */
  blobKey?: string;
  /** The vocal version: its times are moved by the vocal sync to match the karaoke track. */
  isVocal: boolean;
};

type Phase = 'ready' | 'tapping' | 'done';

/**
 * Times the host's own lyrics by tapping along with the song: the host plays the track and taps
 * (Space) the moment each line starts. Nothing is fetched or guessed: the lines are the host's
 * text, the times are the host's taps.
 */
export function LyricsTimer({
  lines,
  source,
  toKaraokeSec,
  onUse,
  onClose,
}: {
  lines: string[];
  source: TimerSource;
  /** Added to every tap, so the result is in karaoke-track time. */
  toKaraokeSec: number;
  onUse: (times: number[]) => void;
  onClose: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>('ready');
  const [taps, setTaps] = useState<number[]>([]);
  const [shift, setShift] = useState(0);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  // Load the track.
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    if (source.file) {
      made = URL.createObjectURL(source.file);
      setUrl(made);
    } else if (source.blobKey) {
      audioUrl(source.blobKey)
        .then((u) => alive && (u ? setUrl(u) : setFailed(true)))
        .catch(() => alive && setFailed(true));
    }
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [source.file, source.blobKey]);

  // Follow the playhead (finer than timeupdate, so the preview lines up).
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setNow(audio.current?.currentTime ?? 0), 40);
    return () => window.clearInterval(id);
  }, [playing]);

  const el = () => audio.current!;
  const play = (from?: number) => {
    const a = el();
    if (from !== undefined) a.currentTime = Math.max(0, from);
    a.play().catch(() => setFailed(true));
  };

  const start = () => {
    setTaps([]);
    setShift(0);
    setPreviewing(false);
    setPhase('tapping');
    play(0);
  };

  const tap = () => {
    if (phase !== 'tapping') return;
    const a = el();
    if (a.paused) return;
    const t = Math.round(a.currentTime * 100) / 100;
    if (taps.length && t <= taps[taps.length - 1]) return;
    const next = [...taps, t];
    setTaps(next);
    if (next.length === lines.length) {
      setPhase('done');
      // Let the last line ring out a little, then stop.
      window.setTimeout(() => audio.current?.pause(), 3000);
    }
  };

  const undo = () => {
    if (!taps.length) return;
    const removed = taps[taps.length - 1];
    const prev = taps[taps.length - 2] ?? 0;
    setTaps(taps.slice(0, -1));
    setPhase('tapping');
    setPreviewing(false);
    // Go back a few seconds before the undone line, never before the line before it.
    play(Math.max(prev + 0.05, removed - 3));
  };

  const togglePause = () => {
    const a = el();
    if (a.paused) play();
    else a.pause();
  };

  const preview = () => {
    setPreviewing(true);
    play(Math.max(0, (taps[0] ?? 0) + shift - 2));
  };

  // Keys: Space / Enter tap, Backspace undoes, P pauses, Esc closes. The game's shortcuts are blocked.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'Escape') onClose();
      else if ((k === ' ' || k === 'Enter') && phase === 'tapping') tap();
      else if (k === 'Backspace') undo();
      else if (k === 'p' || k === 'P') togglePause();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  useEffect(() => () => audio.current?.pause(), []);

  const shifted = shiftTimes(taps, shift);
  // While tapping, the line on screen is the one just tapped; during the preview it follows the times.
  const sungIndex = previewing && shifted.length ? (now < shifted[0] ? -1 : lineAt(shifted, now)) : taps.length - 1;
  const nextIndex = phase === 'tapping' ? taps.length : -1;

  return (
    <div className="timer-backdrop" data-blocks-shortcuts>
      <div className="timer-dialog" role="dialog" aria-modal="true" aria-labelledby="timer-title">
        <div className="timer-head">
          <div>
            <h2 id="timer-title" className="timer-title">
              Time the lyrics
            </h2>
            <p className="timer-sub">
              Playing {source.fileName}
              {source.isVocal ? ' (vocal version)' : ''} · {formatTime(now)} · {taps.length} of {lines.length} lines timed
            </p>
          </div>
          <button type="button" className="ghost" onClick={onClose}>
            <Icon name="close" size={18} />
            Cancel
          </button>
        </div>

        <audio
          ref={audio}
          src={url ?? undefined}
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => {
            setPlaying(false);
            setNow(audio.current?.currentTime ?? 0);
          }}
          onEnded={() => setPlaying(false)}
          hidden
        />

        {failed ? (
          <p className="songs-error" role="alert">
            Could not play {source.fileName} in this browser.
          </p>
        ) : (
          <>
            <div className="timer-lines" aria-live="polite">
              <div className="timer-line timer-line--sung">
                <span className="timer-tag">{previewing ? 'Now' : 'Sung now'}</span>
                <span className="timer-text">{sungIndex >= 0 ? lines[sungIndex] : '…'}</span>
                {sungIndex >= 0 && <span className="timer-time">{formatTime(shifted[sungIndex] ?? 0)}</span>}
              </div>
              {nextIndex >= 0 && nextIndex < lines.length && (
                <div className="timer-line timer-line--next">
                  <span className="timer-tag">Tap when this starts</span>
                  <span className="timer-text">{lines[nextIndex]}</span>
                  <span className="timer-time">
                    {nextIndex + 1} / {lines.length}
                  </span>
                </div>
              )}
            </div>

            {phase === 'ready' && (
              <p className="timer-help">
                Press <strong>Start</strong>, listen, and tap <kbd>Space</kbd> (or the big button) the moment each line starts to be sung.
                Made a mistake? <kbd>Backspace</kbd> undoes the last tap and goes back a few seconds. <kbd>P</kbd> pauses.
              </p>
            )}
            {phase === 'done' && (
              <div className="timer-check">
                <p className="timer-help">
                  All {lines.length} lines timed. Press <strong>Check</strong> to watch them with the music. If the lines come in late, move them
                  earlier; if they come in early, move them later.
                </p>
                <div className="timer-shift" role="group" aria-label="Move every line">
                  <button type="button" className="ghost" onClick={() => setShift((s) => Math.round((s - 0.1) * 10) / 10)}>
                    Earlier 0.1 s
                  </button>
                  <span className="timer-shift-val">{shift > 0 ? `+${shift.toFixed(1)}` : shift.toFixed(1)} s</span>
                  <button type="button" className="ghost" onClick={() => setShift((s) => Math.round((s + 0.1) * 10) / 10)}>
                    Later 0.1 s
                  </button>
                </div>
              </div>
            )}

            <div className="timer-actions">
              {phase === 'ready' && (
                <button type="button" className="cta cta--blue" disabled={!url} onClick={start}>
                  <Icon name="play" size={22} />
                  Start
                </button>
              )}
              {phase === 'tapping' && (
                <>
                  <button type="button" className="ghost" disabled={!taps.length} onClick={undo}>
                    Undo tap
                  </button>
                  <button type="button" className="ghost" onClick={togglePause}>
                    {playing ? 'Pause' : 'Resume'}
                  </button>
                  <button type="button" className="cta cta--gradient timer-tap" disabled={!playing} onClick={tap}>
                    TAP · line {taps.length + 1} starts
                  </button>
                </>
              )}
              {phase === 'done' && (
                <>
                  <button type="button" className="ghost" onClick={start}>
                    Start over
                  </button>
                  <button type="button" className="ghost" onClick={undo}>
                    Undo last tap
                  </button>
                  <button type="button" className="ghost" onClick={previewing && playing ? togglePause : preview}>
                    {previewing && playing ? 'Pause check' : 'Check'}
                  </button>
                  <button
                    type="button"
                    className="cta cta--blue"
                    onClick={() => onUse(shiftTimes(taps, shift + toKaraokeSec))}
                  >
                    Use these timings
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
