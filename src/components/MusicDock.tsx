import { useDispatch, useGame } from '../app/GameContext';
import { useUi } from '../app/UiContext';
import { currentSong, unplayedSongs } from '../app/reducer';
import { Icon } from './Icon';

/** Stage 1 bottom dock: music controls. Never shows the song title. */
export function MusicDock() {
  const state = useGame();
  const dispatch = useDispatch();
  const { setOverlay } = useUi();
  const round = state.round!;
  const song = currentSong(state);
  const status = round.music.status;
  const hasAudio = Boolean(song?.audio);
  const others = unplayedSongs(state).filter((s) => s.id !== round.songId).length;
  const hasPrevious = state.history.some((id) => id !== round.songId);

  const statusText = { playing: 'Playing', paused: 'Paused', stopped: 'Stopped' }[status];
  const dot = { playing: 'status-dot--on', paused: 'status-dot--paused', stopped: 'status-dot--off' }[status];

  const onPlayPause = () => {
    if (status === 'playing') dispatch({ type: 'PAUSE' });
    else if (status === 'paused') dispatch({ type: 'RESUME' });
    else dispatch({ type: 'PLAY' });
  };

  return (
    <nav className="dock dock--purple music-dock" aria-label="Music controls">
      <div className="dock-status" style={{ minWidth: 250 }}>
        <span className={`status-dot ${dot}`} aria-hidden="true" />
        <span>
          {statusText} · Song #<strong style={{ color: '#fff' }}>?</strong> (hidden)
        </span>
      </div>
      <div className="dock-group" style={{ margin: '0 auto' }}>
        <button
          type="button"
          className="icon-btn"
          aria-label="Previous song"
          disabled={!hasPrevious}
          onClick={() => dispatch({ type: 'PREVIOUS_SONG' })}
        >
          <Icon name="prev" />
        </button>
        <button type="button" className="icon-btn" aria-label="Replay song" disabled={!hasAudio} onClick={() => dispatch({ type: 'REPLAY' })}>
          <Icon name="replay" />
        </button>
        <button
          type="button"
          className="play-btn"
          aria-label={status === 'playing' ? 'Pause' : status === 'paused' ? 'Resume' : 'Play'}
          disabled={!hasAudio}
          onClick={onPlayPause}
        >
          <Icon name={status === 'playing' ? 'pause' : 'play'} size={32} />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--pink"
          aria-label="Stop"
          disabled={!hasAudio || status === 'stopped'}
          onClick={() => dispatch({ type: 'STOP' })}
        >
          <Icon name="stop" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Next song"
          disabled={others === 0}
          onClick={() => dispatch({ type: 'NEXT_SONG', rand: Math.random() })}
        >
          <Icon name="next" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Random song"
          disabled={others === 0}
          onClick={() => dispatch({ type: 'RANDOM_SONG', rand: Math.random() })}
        >
          <Icon name="shuffle" />
        </button>
      </div>
      <div className="dock-group" style={{ minWidth: 250, justifyContent: 'flex-end' }}>
        <button type="button" className="dock-btn dock-btn--neutral" onClick={() => dispatch({ type: 'RESTART_ROUND' })}>
          <Icon name="restart" size={20} />
          Restart round
        </button>
        <button type="button" className="dock-btn dock-btn--host" onClick={() => setOverlay('panel')}>
          <Icon name="sliders" size={20} />
          All controls
        </button>
      </div>
    </nav>
  );
}
