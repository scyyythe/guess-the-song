import { useDispatch, useGame } from '../app/GameContext';
import { currentSong } from '../app/reducer';
import { formatTime } from '../app/format';
import { useAudioInfo } from '../audio/AudioController';
import { Icon } from '../components/Icon';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { RoundLabel, ScreenHeader } from '../components/ScreenHeader';
import { Waveform } from '../components/Waveform';
import { MusicDock } from '../components/MusicDock';
import './GuessSong.css';

/** Stage 1. The song title must never appear on this screen. */
export function GuessSong() {
  const state = useGame();
  const dispatch = useDispatch();
  const round = state.round!;
  const song = currentSong(state)!;
  const { elapsed, duration, missingFile } = useAudioInfo();
  const playing = round.music.status === 'playing';
  // The whole song plays, from its start point to the end.
  const total = Math.max(0, (duration || song.audio?.durationSec || 0) - song.clipStartSec);
  const shown = total ? Math.min(elapsed, total) : elapsed;

  let warning: string | null = null;
  if (!song.audio) warning = 'No audio uploaded for this song yet. Add it in All controls › Song library, or skip with Next.';
  else if (missingFile) warning = "This song's audio file isn't stored in this browser. Upload it again in the song library.";

  return (
    <div className="screen screen--guess">
      <ScreenHeader
        left={
          <>
            <span className="stage-pill stage-pill--blue">Stage 1 · Guess the Song</span>
            <RoundLabel>
              Round {round.number} of {state.songs.length}
            </RoundLabel>
          </>
        }
      />

      <main className="guess-body">
        <section className="guess-stage">
          <div className="record" aria-hidden="true">
            <div className={`record-grooves${playing ? ' is-spinning' : ''}`} />
            <div className="record-label">?</div>
          </div>
          <h1 className="guess-headline">NAME THAT SONG!</h1>
          <p className="guess-sub">Shout the title — first correct answer gets to sing it.</p>
          {warning ? (
            <p className="warn guess-warn" role="status">
              <Icon name="alert" /> {warning}
            </p>
          ) : (
            <Waveform playing={playing} height={96} />
          )}
          <div className="progress guess-progress">
            <span>{formatTime(shown)}</span>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${total ? (shown / total) * 100 : 0}%`, background: 'var(--blue)', boxShadow: '0 0 12px var(--blue)' }}
              />
            </div>
            <span>{total ? formatTime(total) : '–:––'}</span>
          </div>
        </section>

        <aside className="side-panel side-panel--pink" aria-labelledby="who-title">
          <h2 id="who-title" className="card-title" style={{ color: 'var(--pink-light)' }}>
            Who guessed it?
          </h2>
          <p className="side-note">Host: tap the player who got it right.</p>
          <div role="radiogroup" aria-labelledby="who-title" className="pick-grid">
            {state.players.map((p, i) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={round.selectedPlayerId === p.id}
                className="pick pick--pink"
                onClick={() => dispatch({ type: 'SELECT_PLAYER', playerId: p.id })}
              >
                <PlayerAvatar player={p} size={32} />
                {p.name}
                {i < 9 && <span className="pick-key" aria-hidden="true">{i + 1}</span>}
              </button>
            ))}
          </div>
          <div className="spacer" />
          <div className="guess-hidden-note">Title stays hidden until you confirm</div>
          <button
            type="button"
            className="cta cta--pink"
            disabled={!round.selectedPlayerId}
            onClick={() => dispatch({ type: 'CONFIRM_ANSWER' })}
          >
            <Icon name="check" size={24} />
            Confirm correct answer
          </button>
          <button type="button" className="ghost" onClick={() => dispatch({ type: 'NOBODY_GOT_IT' })}>
            Nobody got it · Reveal title
          </button>
        </aside>
      </main>

      <MusicDock />
    </div>
  );
}
