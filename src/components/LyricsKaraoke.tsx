import './LyricsKaraoke.css';

const WINDOW = 7;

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

/** Karaoke-style lyrics: numbered lines, a glowing current line, hidden-line placeholders. */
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

  const start = Math.max(0, Math.min(currentLine - 2, lines.length - WINDOW));
  const shown = lines.slice(start, start + WINDOW).map((text, k) => ({ text, i: start + k }));

  return (
    <ol className="karaoke" aria-label="Lyrics">
      {shown.map(({ text, i }) => {
        const hidden = hiddenLines.includes(i);
        const when = i === currentLine ? 'current' : i < currentLine ? 'past' : 'next';
        return (
          <li key={i} className={`karaoke-line karaoke-line--${when}`} aria-current={when === 'current' ? 'true' : undefined}>
            <span className="karaoke-num">{String(i + 1).padStart(2, '0')}</span>
            {hidden ? (
              <span className="karaoke-hidden">
                <span className="karaoke-bars" aria-hidden="true">
                  <span style={{ width: 90 }} />
                  <span style={{ width: 140 }} />
                  <span style={{ width: 70 }} />
                </span>
                hidden
              </span>
            ) : (
              <span
                key={when === 'current' ? `cur-${i}` : undefined}
                className="karaoke-text"
                style={
                  when === 'current'
                    ? { animationDuration: `${sweepSec}s`, animationPlayState: sweepPaused ? 'paused' : 'running' }
                    : undefined
                }
              >
                {text}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
