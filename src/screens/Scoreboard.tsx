import { useDispatch, useGame } from '../app/GameContext';
import { useUi } from '../app/UiContext';
import { currentSong, leaders, rankings, singer } from '../app/reducer';
import type { Player } from '../app/types';
import { ExitGame } from '../components/ExitGame';
import { Icon } from '../components/Icon';
import { PlayerAvatar } from '../components/PlayerAvatar';
import './Scoreboard.css';

const COLORS = ['var(--purple)', 'var(--blue)', 'var(--pink)'];

/**
 * Three uses: round end (stage "ended"), an overlay opened from the stage,
 * and the winner screen when the game is finished.
 */
export function Scoreboard({ asOverlay = false }: { asOverlay?: boolean }) {
  const state = useGame();
  const dispatch = useDispatch();
  const { setOverlay } = useUi();
  const finished = state.phase === 'finished';
  const round = state.round;
  const ranked = rankings(state);
  const top = leaders(state);
  const best = Math.max(1, ...state.players.map((p) => p.score));
  const total = state.songs.length;

  let pill = `Round ${round?.number ?? 0} of ${total} · in progress`;
  if (finished) pill = `Game over · ${state.playedSongIds.length} of ${total}`;
  else if (round?.stage === 'ended') pill = `After round ${round.number} of ${total}`;

  return (
    <div className={`screen screen--score${asOverlay ? ' screen--overlay' : ''}`} role={asOverlay ? 'dialog' : undefined} aria-modal={asOverlay || undefined} aria-labelledby="score-title">
      <header className="screen-header">
        <h1 id="score-title" className="score-heading">
          {finished ? 'And the winner is…' : 'Scoreboard'}
        </h1>
        <div className="screen-header-right">
          {!finished && round?.stage === 'ended' && <RoundResult />}
          <span className="pill pill--blue">{pill}</span>
          {!asOverlay && <ExitGame />}
        </div>
      </header>

      <main className="score-body">
        <LeaderCard leaders={top} finished={finished} />

        <section className="score-rankings" aria-labelledby="rankings-title">
          <div className="card-head" style={{ padding: '0 6px' }}>
            <h2 id="rankings-title" className="card-title" style={{ color: 'var(--purple-light)' }}>
              Rankings
            </h2>
            <span className="card-meta" style={{ fontSize: 17 }}>
              Host can add or remove points on any row
            </span>
          </div>
          <ol className="score-list">
            {ranked.map((p) => {
              const rank = 1 + state.players.filter((o) => o.score > p.score).length;
              const isTop = top.some((t) => t.id === p.id);
              return (
                <li key={p.id} className={`score-row${isTop ? ' is-top' : ''}`}>
                  <span className="score-rank">{rank}</span>
                  <PlayerAvatar player={p} size={52} />
                  <div className="score-name-wrap">
                    <span className="score-name">
                      {p.name}
                      {isTop && <Icon name="crown" size={22} label="Leader" />}
                    </span>
                    <div className="score-bar">
                      <div
                        style={{
                          width: `${(p.score / best) * 100}%`,
                          background: COLORS[p.colorIndex],
                          boxShadow: `0 0 10px ${COLORS[p.colorIndex]}`,
                        }}
                      />
                    </div>
                  </div>
                  <span className="score-points">{p.score}</span>
                  <div className="score-adjust">
                    <button
                      type="button"
                      className="score-adj"
                      aria-label={`Remove a point from ${p.name}`}
                      disabled={p.score === 0}
                      onClick={() => dispatch({ type: 'ADJUST_SCORE', playerId: p.id, delta: -1 })}
                    >
                      <Icon name="minus" />
                    </button>
                    <button
                      type="button"
                      className="score-adj score-adj--plus"
                      aria-label={`Add a point to ${p.name}`}
                      onClick={() => dispatch({ type: 'ADJUST_SCORE', playerId: p.id, delta: 1 })}
                    >
                      <Icon name="plus" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      <footer className="score-footer">
        {finished ? (
          <button type="button" className="cta cta--purple score-cta" onClick={() => dispatch({ type: 'NEW_GAME' })}>
            <Icon name="restart" />
            New game
          </button>
        ) : asOverlay ? (
          <>
            <button type="button" className="ghost score-ghost" onClick={() => dispatch({ type: 'END_GAME' })}>
              <Icon name="trophy" size={20} />
              End game &amp; show winner
            </button>
            <button type="button" className="cta cta--purple score-cta" onClick={() => setOverlay('none')} autoFocus>
              <Icon name="arrowLeft" />
              Back to stage
            </button>
          </>
        ) : (
          <>
            <button type="button" className="ghost score-ghost" onClick={() => dispatch({ type: 'RESTART_ROUND' })}>
              <Icon name="restart" size={20} />
              Restart round
            </button>
            <button type="button" className="ghost score-ghost" onClick={() => setOverlay('panel')}>
              <Icon name="sliders" size={20} />
              All controls
            </button>
            <div className="spacer" />
            <button type="button" className="ghost score-ghost" onClick={() => dispatch({ type: 'END_GAME' })}>
              <Icon name="trophy" size={20} />
              End game &amp; show winner
            </button>
            <button
              type="button"
              className="cta cta--purple score-cta"
              onClick={() => dispatch({ type: 'NEXT_ROUND', rand: Math.random() })}
            >
              {state.playedSongIds.length >= total ? 'Show winner' : 'Next round'}
              <Icon name="arrowRight" />
            </button>
          </>
        )}
      </footer>
    </div>
  );
}

function RoundResult() {
  const state = useGame();
  const song = currentSong(state);
  const who = singer(state);
  const pts = state.round!.pointsAwarded;
  const text = !who
    ? `Nobody got it · it was “${song?.title}”`
    : pts > 0
      ? `+${pts} to ${who.name} · “${song?.title}”`
      : `${who.name} · “${song?.title}”`;
  return <span className="score-result">{text}</span>;
}

function LeaderCard({ leaders, finished }: { leaders: Player[]; finished: boolean }) {
  const tie = leaders.length > 1;
  const badge = finished ? (tie ? "WINNERS · IT'S A TIE" : 'WINNER') : tie ? 'TOP SCORERS · TIED' : 'TOP SCORER';

  if (leaders.length === 0) {
    return (
      <section className="score-leader score-leader--empty">
        <span className="score-crown score-crown--dim">
          <Icon name="crown" size={88} />
        </span>
        <div className="score-badge">{finished ? 'NO WINNER' : 'TOP SCORER'}</div>
        <div className="score-leader-points" style={{ color: 'var(--text-soft)' }}>
          No points yet
        </div>
        <p className="score-leader-stats">Award points after each performance to crown a leader.</p>
      </section>
    );
  }

  return (
    <section className="score-leader" aria-label={badge}>
      <span className="score-crown">
        <Icon name="crown" size={tie ? 64 : 88} />
      </span>
      <div className="score-badge">{badge}</div>
      <div className={`score-leader-people${tie ? ' is-tie' : ''}`}>
        {leaders.slice(0, 3).map((p) => (
          <div key={p.id} className="score-leader-person">
            <PlayerAvatar player={p} size={tie ? 96 : 150} />
            <div className="score-leader-name" style={{ fontSize: tie ? 36 : 64 }}>
              {p.name}
            </div>
            <div className="score-leader-stats">
              {p.guessed} {p.guessed === 1 ? 'song' : 'songs'} guessed · {p.sung} sung from memory
            </div>
          </div>
        ))}
      </div>
      {leaders.length > 3 && <div className="score-leader-stats">and {leaders.length - 3} more</div>}
      <div className="score-leader-points">
        {leaders[0].score} {leaders[0].score === 1 ? 'point' : 'points'}
      </div>
    </section>
  );
}
