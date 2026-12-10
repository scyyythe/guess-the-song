import { useEffect, useId, useState } from 'react';
import { useDispatch, useGame } from '../app/GameContext';
import { useUi } from '../app/UiContext';
import { currentSong, MAX_POINTS, singer } from '../app/reducer';
import { Icon } from '../components/Icon';
import { SEEK_STEP, seekMusic, useAudioInfo } from '../audio/AudioController';
import { formatTime } from '../app/format';
import { LyricsKaraoke } from '../components/LyricsKaraoke';
import { MusicPill } from '../components/MusicPill';
import { RoundLabel, ScreenHeader } from '../components/ScreenHeader';
import './SingChallenge.css';

const PRESETS = [1];

/** Stage 2 (and the reveal just before it). */
export function SingChallenge() {
  const state = useGame();
  const dispatch = useDispatch();
  const { setOverlay } = useUi();
  const round = state.round!;
  const song = currentSong(state)!;
  const player = singer(state);
  const { lyrics } = round;
  const status = round.music.status;
  const hasAudio = Boolean(song.audio);
  const singing = round.stage === 'singing';
  const { hasVocal, vocalsOn, blankSilent, elapsed, duration } = useAudioInfo();
  const canSeek = singing && hasAudio && status !== 'stopped';

  const total = song.lyrics.length;
  const times = song.lyricTimes;
  const synced = Boolean(times?.length);
  const sweepSec = synced
    ? Math.max(1, (times![lyrics.currentLine + 1] ?? times![lyrics.currentLine] + 4) - times![lyrics.currentLine])
    : 6;
  const canHideNext = lyrics.panelVisible && song.lyrics.some((_, i) => i > lyrics.currentLine && !lyrics.hiddenLines.includes(i));

  return (
    <div className="screen screen--sing">
      <ScreenHeader
        left={
          <>
            <span className="stage-pill stage-pill--pink">Stage 2 · Sing it</span>
            <RoundLabel>
              Round {round.number} of {state.songs.length}
            </RoundLabel>
          </>
        }
        right={singing ? <MusicPill status={status} vocals={hasVocal ? vocalsOn : undefined} blank={blankSilent} /> : undefined}
      />

      <main className="sing-body">
        <section className="sing-main">
          <div className="sing-who">
            <div className="sing-mic" aria-hidden="true">
              <Icon name="mic" size={40} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="sing-singer">{player ? `${player.name} is on the mic` : 'Title revealed'}</div>
              <h1 className="sing-title">{song.title}</h1>
            </div>
          </div>
          <LyricsKaraoke
            lines={song.lyrics}
            currentLine={lyrics.currentLine}
            hiddenLines={lyrics.hiddenLines}
            panelVisible={lyrics.panelVisible}
            sweepSec={sweepSec}
            sweepPaused={synced && (!singing || status !== 'playing')}
          />
          {(synced || hasVocal || (lyrics.hiddenLines.length > 0 && lyrics.panelVisible)) && (
            <p className="sing-synced">
              {[
                synced && 'Lyrics follow the music while it plays',
                hasVocal && 'Vocals play while the lyrics show · Hide lyrics switches to the karaoke track',
                lyrics.hiddenLines.length > 0 && lyrics.panelVisible && 'The music goes silent on blank lines',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </section>

        {singing ? (
          <JudgePanel />
        ) : (
          <aside className="side-panel side-panel--pink">
            <h2 className="card-title" style={{ color: 'var(--pink-light)' }}>
              Correct!
            </h2>
            <p className="side-note">
              {player?.name} guessed it. When {player?.name} is ready, start singing: the music restarts from the song's start point.
            </p>
            <div className="spacer" />
            <button type="button" className="cta cta--gradient sing-start" onClick={() => dispatch({ type: 'START_SINGING' })}>
              <Icon name="mic" size={28} />
              START SINGING
            </button>
            <button type="button" className="ghost" onClick={() => setOverlay('scoreboard')}>
              View scoreboard
            </button>
          </aside>
        )}
      </main>

      <nav className="dock dock--pink" aria-label="Lyrics and music controls">
        <span className="dock-label" style={{ color: 'var(--pink-light)' }}>
          LYRICS
        </span>
        <button type="button" className="dock-btn" disabled={lyrics.panelVisible} onClick={() => dispatch({ type: 'SHOW_LYRICS' })}>
          Show lyrics
        </button>
        <button type="button" className="dock-btn" disabled={!lyrics.panelVisible} onClick={() => dispatch({ type: 'HIDE_LYRICS' })}>
          Hide lyrics
        </button>
        <button
          type="button"
          className="dock-btn"
          disabled={lyrics.panelVisible && lyrics.hiddenLines.length === 0}
          onClick={() => dispatch({ type: 'REVEAL_ALL' })}
        >
          Reveal all
        </button>
        <button type="button" className="dock-btn dock-btn--primary" disabled={!canHideNext} onClick={() => dispatch({ type: 'HIDE_NEXT_LINE' })}>
          Hide next line
        </button>
        <button type="button" className="dock-btn" disabled={!canHideNext} onClick={() => dispatch({ type: 'HIDE_REMAINING' })}>
          Hide remaining
        </button>
        <span className="dock-divider" aria-hidden="true" />
        <button
          type="button"
          className="icon-btn icon-btn--pink"
          aria-label="Previous lyric line"
          disabled={lyrics.currentLine === 0}
          onClick={() => dispatch({ type: 'PREV_LINE' })}
        >
          <Icon name="lineUp" />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--pink"
          aria-label="Next lyric line"
          disabled={lyrics.currentLine >= total - 1}
          onClick={() => dispatch({ type: 'NEXT_LINE' })}
        >
          <Icon name="lineDown" />
        </button>
        <div className="spacer" />
        <span className="dock-label" style={{ color: 'var(--purple-light)' }}>
          MUSIC
        </span>
        <button
          type="button"
          className="icon-btn icon-btn--purple"
          aria-label={`Back ${SEEK_STEP} seconds`}
          title={`Back ${SEEK_STEP} s (Shift + ←)`}
          disabled={!canSeek}
          onClick={() => seekMusic(-SEEK_STEP)}
        >
          <Icon name="rewind" />
        </button>
        <span className="dock-time" aria-label="Song position">
          {formatTime(song.clipStartSec + elapsed)}
          {duration > 0 && <span className="dock-time-total"> / {formatTime(duration)}</span>}
        </span>
        <button
          type="button"
          className="icon-btn icon-btn--purple"
          aria-label={`Forward ${SEEK_STEP} seconds`}
          title={`Forward ${SEEK_STEP} s (Shift + →)`}
          disabled={!canSeek}
          onClick={() => seekMusic(SEEK_STEP)}
        >
          <Icon name="forward" />
        </button>
        <button
          type="button"
          className="dock-btn dock-btn--amber"
          disabled={!hasAudio}
          onClick={() =>
            dispatch({ type: status === 'playing' ? 'PAUSE' : status === 'paused' ? 'RESUME' : 'PLAY' })
          }
        >
          <Icon name={status === 'playing' ? 'stop' : 'play'} size={18} />
          {status === 'playing' ? 'Stop music' : status === 'paused' ? 'Resume music' : 'Play music'}
        </button>
        <button type="button" className="icon-btn icon-btn--purple" aria-label="All controls" onClick={() => setOverlay('panel')}>
          <Icon name="sliders" />
        </button>
      </nav>
    </div>
  );
}

function JudgePanel() {
  const state = useGame();
  const dispatch = useDispatch();
  const { setOverlay } = useUi();
  const round = state.round!;
  const player = singer(state);
  const pts = round.pendingPoints;
  const customId = useId();
  const isPreset = PRESETS.includes(pts);
  const [custom, setCustom] = useState(isPreset ? '' : String(pts));

  useEffect(() => {
    if (PRESETS.includes(pts)) setCustom('');
  }, [pts]);

  return (
    <aside className="side-panel side-panel--blue sing-judge" aria-labelledby="judge-title">
      <h2 id="judge-title" className="card-title" style={{ color: 'var(--blue-light)' }}>
        Judge the performance
      </h2>
      <p className="side-note">Pick points for {player?.name}</p>
      <div role="radiogroup" aria-labelledby="judge-title" className="sing-points">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={isPreset && pts === p}
            className="pick pick--blue sing-point"
            onClick={() => dispatch({ type: 'SET_POINTS', points: p })}
          >
            +{p}
          </button>
        ))}
      </div>
      <div className="sing-custom">
        <label htmlFor={customId}>Custom points</label>
        <input
          id={customId}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_POINTS}
          placeholder="–"
          value={custom}
          onChange={(e) => {
            setCustom(e.target.value);
            const n = Number(e.target.value);
            if (e.target.value !== '' && Number.isFinite(n) && n >= 1) dispatch({ type: 'SET_POINTS', points: n });
          }}
        />
      </div>
      <button type="button" className="cta cta--blue" onClick={() => dispatch({ type: 'AWARD_POINTS' })}>
        <Icon name="star" size={24} />
        Award +{pts} to {player?.name}
      </button>
      <div className="spacer" />
      <button type="button" className="ghost" onClick={() => setOverlay('scoreboard')}>
        View scoreboard
      </button>
      <button type="button" className="cta cta--purple sing-next" onClick={() => dispatch({ type: 'NEXT_ROUND', rand: Math.random() })}>
        Next round
        <Icon name="arrowRight" />
      </button>
    </aside>
  );
}
