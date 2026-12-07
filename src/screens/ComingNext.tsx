import { useDispatch, useGame } from '../app/GameContext';

/**
 * TEMPORARY stand-in until the Stage 1 screen is built.
 * It never shows the song title (Stage 1 rule).
 */
export function ComingNext() {
  const { round, songs } = useGame();
  const dispatch = useDispatch();
  return (
    <div
      style={{
        position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 16, textAlign: 'center',
      }}
    >
      <span className="pill pill--blue">STAGE 1 · GUESS THE SONG</span>
      <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: 56 }}>
        Round {round?.number} of {songs.length}
      </h1>
      <p style={{ margin: 0, fontSize: 22, color: 'var(--muted)' }}>
        The Guess the Song screen is the next thing to build.
      </p>
      <button type="button" className="btn btn--secondary" style={{ height: 56, padding: '0 24px' }} onClick={() => dispatch({ type: 'BACK_TO_SETUP' })}>
        Back to dashboard
      </button>
    </div>
  );
}
