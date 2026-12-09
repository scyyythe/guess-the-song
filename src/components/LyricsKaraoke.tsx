import { blankWords } from '../app/format';
import './LyricsKaraoke.css';

type Props = {
  lines: string[];
  currentLine: number;
  hiddenLines: number[];
  panelVisible: boolean;
  /** Seconds the pink sweep takes across the current line. */
  sweepSec?: number;
  /** Freeze the sweep (timed lyrics while the music is stopped). */
  sweepPaused?: boolean;
};

/** Karaoke-style lyrics: one glowing line at a time, or blanks (one per word) when that line is hidden. */
export function LyricsKaraoke({ lines, currentLine, hiddenLines, panelVisible, sweepSec = 6, sweepPaused = false }: Props) {
  if (!panelVisible) {
    return (
      <div className="karaoke karaoke--empty" role="status">
        <div className="karaoke-big">NO LYRICS!</div>
        <div className="karaoke-hint">Keep singing from memory</div>
      </div>
    );
  }
  if (lines.length === 0) {
    return (
      <div className="karaoke karaoke--empty" role="status">
        <div className="karaoke-big karaoke-big--soft">No lyrics uploaded</div>
        <div className="karaoke-hint">Sing it from memory, or add authorized lyrics in the song library.</div>
      </div>
    );
  }

  // Only the current line is on screen; the singer never sees what comes next.
  const i = Math.min(Math.max(0, currentLine), lines.length - 1);
  const hidden = hiddenLines.includes(i);

  return (
    <div className="karaoke karaoke--single">
      <ol className="karaoke-list" aria-label="Lyrics">
        <li key={i} value={i + 1} className="karaoke-line karaoke-line--current" aria-current="true">
          <span className="karaoke-num">{String(i + 1).padStart(2, '0')}</span>
          {hidden ? (
            <span className="karaoke-blanks" aria-label="Hidden line: sing it">
              {blankWords(lines[i]).map((w, k) => (
                <span key={k} className="karaoke-blank-word" aria-hidden="true">
                  {w.before}
                  {w.size > 0 && <span className="karaoke-blank" style={{ width: `${0.36 * w.size + 0.5}em` }} />}
                  {w.after}
                </span>
              ))}
            </span>
          ) : (
            <span
              key={`cur-${i}`}
              className="karaoke-text"
              style={{ animationDuration: `${sweepSec}s`, animationPlayState: sweepPaused ? 'paused' : 'running' }}
            >
              {lines[i]}
            </span>
          )}
        </li>
      </ol>
      <p className="karaoke-count">
        Line {i + 1} of {lines.length}
      </p>
    </div>
  );
}
