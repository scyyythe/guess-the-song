import { useId, useState, type FormEvent } from 'react';
import { useDispatch, useGame } from '../app/GameContext';
import { useUi } from '../app/UiContext';
import { canStartGame, manualPick, MAX_NAME_LENGTH, songNumber, unplayedSongs, validatePlayerName } from '../app/reducer';
import { SongListEditor } from '../components/SongListEditor';
import type { SelectionMode, Song } from '../app/types';
import { Icon } from '../components/Icon';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { WaveStrip } from '../components/WaveStrip';
import { CloudButton } from '../cloud/CloudButton';
import './MainDashboard.css';

export function MainDashboard() {
  const state = useGame();
  const total = state.songs.length;
  const played = state.playedSongIds.length;

  return (
    <div className="dash">
      <header className="dash-header">
        <div className="dash-brand">
          <div className="dash-logo">
            <Icon name="mic" size={32} />
          </div>
          <div>
            <h1 className="dash-title">
              Guess the Song <span className="dash-amp">&amp;</span> Sing It
            </h1>
            <p className="dash-subtitle">Host dashboard · Party night</p>
          </div>
        </div>
        <div className="dash-pills">
          <CloudButton />
          <span className="pill pill--blue">
            Round {state.round?.number ?? 0} of {total}
          </span>
          <span className="pill pill--purple">HOST MODE</span>
        </div>
      </header>

      <main className="dash-body">
        <PlayersCard />
        <SongsCard played={played} total={total} />
        <section className="dash-right" aria-label="Game setup">
          <PickingCard />
          <div className="card dash-stats">
            <Stat value={state.players.length} label="Players" color="var(--purple-light)" />
            <Stat value={total} label="Songs" color="var(--blue-light)" />
            <Stat value={2} label="Stages" color="var(--pink-light)" />
          </div>
          <StartButton />
        </section>
      </main>

      <WaveStrip />
    </div>
  );
}

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div>
      <div className="dash-stat-value" style={{ color }}>
        {value}
      </div>
      <div className="dash-stat-label">{label}</div>
    </div>
  );
}

function PlayersCard() {
  const state = useGame();
  const dispatch = useDispatch();
  const inputId = useId();
  const errorId = useId();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const problem = validatePlayerName(state, name);
    if (problem) {
      setError(problem);
      return;
    }
    dispatch({ type: 'ADD_PLAYER', id: crypto.randomUUID(), name });
    setName('');
    setError(null);
  };

  const n = state.players.length;

  return (
    <section className="card dash-players" aria-labelledby="players-title">
      <div className="card-head">
        <h2 id="players-title" className="card-title" style={{ color: 'var(--purple-light)' }}>
          Players
        </h2>
        <span className="card-meta">{n} registered</span>
      </div>

      <form className="dash-add" onSubmit={onSubmit} noValidate>
        <label htmlFor={inputId} className="visually-hidden">
          Player name
        </label>
        <input
          id={inputId}
          className="dash-input"
          placeholder="Type a player name"
          autoComplete="off"
          maxLength={MAX_NAME_LENGTH}
          value={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
        />
        <button type="submit" className="btn btn--primary dash-add-btn">
          Add
        </button>
      </form>
      <p id={errorId} className="dash-error" role="status" aria-live="polite">
        {error ?? ''}
      </p>

      {n === 0 ? (
        <p className="dash-empty">No players yet. Add everyone who wants to sing before you start.</p>
      ) : (
        <ul className="dash-player-list">
          {state.players.map((p) => (
            <li key={p.id} className="dash-player">
              <PlayerAvatar player={p} />
              <span className="dash-player-name">{p.name}</span>
              <button
                type="button"
                className="dash-icon-btn"
                aria-label={`Remove ${p.name}`}
                onClick={() => dispatch({ type: 'REMOVE_PLAYER', id: p.id })}
              >
                <Icon name="close" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReadyDots({ song }: { song: Song }) {
  const hasAudio = Boolean(song.audio);
  const hasLyrics = song.lyrics.length > 0;
  return (
    <>
      <span
        className={`dot dot--audio${hasAudio ? ' is-on' : ''}`}
        role="img"
        aria-label={hasAudio ? 'Audio uploaded' : 'No audio'}
      />
      <span
        className={`dot dot--lyrics${hasLyrics ? ' is-on' : ''}`}
        role="img"
        aria-label={hasLyrics ? 'Lyrics uploaded' : 'No lyrics'}
      />
    </>
  );
}

function SongsCard({ played, total }: { played: number; total: number }) {
  const state = useGame();
  const dispatch = useDispatch();
  const manual = state.selectionMode === 'manual';
  const picked = manual ? manualPick(state) : undefined;
  const { setOverlay } = useUi();
  // The room sees this screen: titles stay hidden unless the host shows them.
  const [showTitles, setShowTitles] = useState(false);
  const [editing, setEditing] = useState(false);
  const rows = Math.max(1, Math.ceil(state.songs.length / 2));

  return (
    <section className="card dash-songs" aria-labelledby="songs-title">
      <div className="card-head">
        <h2 id="songs-title" className="card-title" style={{ color: 'var(--blue-light)' }}>
          Song collection
        </h2>
        <div className="dash-legend">
          <span>
            <span className="dot dot--audio is-on" aria-hidden="true" />
            Audio
          </span>
          <span>
            <span className="dot dot--lyrics is-on" aria-hidden="true" />
            Lyrics
          </span>
          <span className="dash-played-count">
            {played} of {total} played
          </span>
        </div>
      </div>

      <ol
        className="dash-song-grid"
        style={{ gridTemplateRows: `repeat(${rows}, auto)` }}
        {...(manual ? { role: 'radiogroup', 'aria-label': 'Pick the next song' } : {})}
      >
        {state.songs.map((song) => {
          const isPlayed = state.playedSongIds.includes(song.id);
          const num = songNumber(state, song.id);
          const body = (
            <>
              <span className="dash-song-num">{num}</span>
              {showTitles ? (
                <span className="dash-song-title">{song.title}</span>
              ) : (
                <span className="dash-song-title is-hidden">
                  <span className="dash-mask" aria-hidden="true" />
                  <span className="visually-hidden">Song {num}, title hidden</span>
                </span>
              )}
              {isPlayed && (
                <span className="dash-song-played">
                  <Icon name="check" size={16} /> Played
                </span>
              )}
              <ReadyDots song={song} />
            </>
          );
          if (!manual) {
            return (
              <li key={song.id} className={`dash-song${isPlayed ? ' is-played' : ''}`}>
                {body}
              </li>
            );
          }
          const checked = picked?.id === song.id;
          return (
            <li key={song.id} className="dash-song-slot">
              <button
                type="button"
                role="radio"
                aria-checked={checked}
                disabled={isPlayed}
                className={`dash-song dash-song--pick${isPlayed ? ' is-played' : ''}${checked ? ' is-picked' : ''}`}
                onClick={() => dispatch({ type: 'SELECT_MANUAL_SONG', songId: song.id })}
              >
                {body}
              </button>
            </li>
          );
        })}
        {state.songs.length === 0 && <li className="dash-songs-empty">No songs yet. Use Edit songs to add some.</li>}
      </ol>

      <div className="dash-songs-foot">
        <p className="dash-helper">
          Hollow dots = not uploaded yet.
        </p>
        <div className="dash-songs-actions">
          <button
            type="button"
            className="btn btn--secondary dash-library-btn"
            aria-pressed={showTitles}
            onClick={() => setShowTitles((v) => !v)}
          >
            <Icon name={showTitles ? 'eyeOff' : 'eye'} size={20} />
            {showTitles ? 'Hide titles' : 'Show titles'}
          </button>
          <button type="button" className="btn btn--secondary dash-library-btn" onClick={() => setEditing(true)}>
            <Icon name="pencil" size={20} />
            Edit songs
          </button>
          <button type="button" className="btn btn--secondary dash-library-btn" onClick={() => setOverlay('panel')}>
            <Icon name="upload" size={20} />
            Song library
          </button>
        </div>
      </div>
      {editing && <SongListEditor onClose={() => setEditing(false)} />}
    </section>
  );
}

function PickingCard() {
  const state = useGame();
  const dispatch = useDispatch();
  const [confirmReset, setConfirmReset] = useState(false);
  const modes: { mode: SelectionMode; label: string; icon: 'shuffle' | 'list' }[] = [
    { mode: 'random', label: 'Random', icon: 'shuffle' },
    { mode: 'manual', label: 'Manual', icon: 'list' },
  ];

  return (
    <div className="card dash-picking">
      <h2 className="card-title" style={{ color: 'var(--pink-light)' }}>
        How songs are picked
      </h2>
      <div role="radiogroup" aria-label="Song order" className="dash-modes">
        {modes.map(({ mode, label, icon }) => {
          const checked = state.selectionMode === mode;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={checked}
              className={`dash-mode${checked ? ' is-checked' : ''}`}
              onClick={() => dispatch({ type: 'SET_SELECTION_MODE', mode })}
            >
              <Icon name={icon} />
              {label}
            </button>
          );
        })}
      </div>
      <p className="dash-helper">
        {state.selectionMode === 'random'
          ? `No song repeats until all ${state.songs.length} are played.`
          : `Tap an unplayed song in the list to play it next. No repeats until all ${state.songs.length} are played.`}
      </p>
      {confirmReset ? (
        <div className="dash-confirm" role="group" aria-label="Confirm reset">
          <span>Mark all {state.songs.length} songs unplayed?</span>
          <div className="dash-confirm-actions">
            <button
              type="button"
              className="btn btn--danger"
              autoFocus
              onClick={() => {
                dispatch({ type: 'RESET_COLLECTION' });
                setConfirmReset(false);
              }}
            >
              Reset
            </button>
            <button type="button" className="btn btn--secondary" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn--secondary dash-reset"
          disabled={state.playedSongIds.length === 0}
          onClick={() => setConfirmReset(true)}
        >
          <Icon name="restart" size={20} />
          Reset collection
        </button>
      )}
    </div>
  );
}

function StartButton() {
  const state = useGame();
  const dispatch = useDispatch();
  const enabled = canStartGame(state);
  const nextRound = state.playedSongIds.length + 1;

  let sub = `Round ${nextRound} · Guess the Song`;
  if (state.players.length === 0) sub = 'Add at least 1 player to start';
  else if (unplayedSongs(state).length === 0) sub = 'All songs played · reset the collection';
  else if (state.selectionMode === 'manual') sub = `Round ${nextRound} · Song ${songNumber(state, manualPick(state)?.id)}`;

  return (
    <button
      type="button"
      className="dash-start"
      disabled={!enabled}
      onClick={() => dispatch({ type: 'START_GAME', rand: Math.random() })}
    >
      <span className="dash-start-label">
        <Icon name="play" size={30} />
        START GAME
      </span>
      <span className="dash-start-sub">{sub}</span>
    </button>
  );
}
