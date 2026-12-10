import { CloudButton } from '../cloud/CloudButton';
import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { useDispatch, useGame } from '../app/GameContext';
import { useUi } from '../app/UiContext';
import { currentSong, singer, songNumber, titleRevealed, unplayedSongs, type Action } from '../app/reducer';
import { deleteAudio, forgetUrl, putAudio, readDuration } from '../app/audioStore';
import { formatTime, parseLyricsInput, parseTime, toLrc } from '../app/format';
import { SHORTCUTS } from '../app/shortcuts';
import { useAudioInfo } from '../audio/AudioController';
import { Icon, type IconName } from '../components/Icon';
import { LyricsTimer, type TimerSource } from '../components/LyricsTimer';
import './HostPanel.css';

type Tone = 'purple' | 'pink' | 'blue';

type Control = {
  label: string;
  icon: IconName;
  action?: Action | (() => Action);
  enabled: boolean;
  primary?: boolean;
};

/** Every host control in one place. Opens over the stage. */
export function HostPanel() {
  const state = useGame();
  const dispatch = useDispatch();
  const { setOverlay } = useUi();
  const round = state.round;
  const song = currentSong(state);
  const inPlay = state.phase === 'playing' && Boolean(round);
  const stage = round?.stage;
  const status = round?.music.status ?? 'stopped';
  const hasAudio = Boolean(song?.audio);
  const others = round ? unplayedSongs(state).filter((s) => s.id !== round.songId).length : 0;
  const hasPrev = round ? state.history.some((id) => id !== round.songId) : false;
  const lyricsOn = inPlay && (stage === 'revealed' || stage === 'singing');
  const lyrics = round?.lyrics;
  const lineCount = song?.lyrics.length ?? 0;
  const canHideNext =
    lyricsOn && song!.lyrics.some((_, i) => i > lyrics!.currentLine && !lyrics!.hiddenLines.includes(i));
  const rand = () => Math.random();

  const music: Control[] = [
    { label: 'Play', icon: 'play', action: { type: 'PLAY' }, enabled: inPlay && hasAudio && stage !== 'ended', primary: true },
    { label: 'Pause', icon: 'pause', action: { type: 'PAUSE' }, enabled: inPlay && status === 'playing' },
    { label: 'Resume', icon: 'play', action: { type: 'RESUME' }, enabled: inPlay && status === 'paused' },
    { label: 'Stop', icon: 'stop', action: { type: 'STOP' }, enabled: inPlay && status !== 'stopped' },
    { label: 'Replay', icon: 'replay', action: { type: 'REPLAY' }, enabled: inPlay && hasAudio && stage !== 'ended' },
    { label: 'Next song', icon: 'next', action: () => ({ type: 'NEXT_SONG', rand: rand() }), enabled: inPlay && others > 0 },
    { label: 'Previous song', icon: 'prev', action: { type: 'PREVIOUS_SONG' }, enabled: inPlay && hasPrev },
    { label: 'Random song', icon: 'shuffle', action: () => ({ type: 'RANDOM_SONG', rand: rand() }), enabled: inPlay && others > 0 },
  ];

  const lyricControls: Control[] = [
    { label: 'Show lyrics', icon: 'eye', action: { type: 'SHOW_LYRICS' }, enabled: lyricsOn && !lyrics!.panelVisible },
    { label: 'Hide lyrics', icon: 'eyeOff', action: { type: 'HIDE_LYRICS' }, enabled: lyricsOn && lyrics!.panelVisible },
    { label: 'Reveal all', icon: 'list', action: { type: 'REVEAL_ALL' }, enabled: lyricsOn },
    { label: 'Hide next line', icon: 'hideOne', action: { type: 'HIDE_NEXT_LINE' }, enabled: canHideNext, primary: true },
    { label: 'Hide remaining', icon: 'hideRest', action: { type: 'HIDE_REMAINING' }, enabled: canHideNext },
    { label: 'Previous line', icon: 'lineUp', action: { type: 'PREV_LINE' }, enabled: lyricsOn && lyrics!.currentLine > 0 },
    { label: 'Next line', icon: 'lineDown', action: { type: 'NEXT_LINE' }, enabled: lyricsOn && lyrics!.currentLine < lineCount - 1 },
  ];

  const game: Control[] = [
    { label: 'Confirm answer', icon: 'check', action: { type: 'CONFIRM_ANSWER' }, enabled: inPlay && stage === 'guessing' && Boolean(round?.selectedPlayerId), primary: true },
    { label: 'Start singing', icon: 'mic', action: { type: 'START_SINGING' }, enabled: inPlay && stage === 'revealed' },
    { label: `Award +${round?.pendingPoints ?? 1}`, icon: 'star', action: { type: 'AWARD_POINTS' }, enabled: inPlay && stage === 'singing' },
    { label: 'Next round', icon: 'arrowRight', action: () => ({ type: 'NEXT_ROUND', rand: rand() }), enabled: inPlay },
    { label: 'Restart round', icon: 'restart', action: { type: 'RESTART_ROUND' }, enabled: inPlay },
    { label: 'Nobody got it', icon: 'eye', action: { type: 'NOBODY_GOT_IT' }, enabled: inPlay && stage === 'guessing' },
  ];

  const run = (c: Control) => {
    if (!c.action) return;
    dispatch(typeof c.action === 'function' ? c.action() : c.action);
  };

  return (
    <div className="screen screen--panel host" role="dialog" aria-modal="true" aria-labelledby="host-title">
      <header className="screen-header">
        <div>
          <h1 id="host-title" className="host-title">
            Host control panel
          </h1>
          <p className="host-sub">
            Everything the host needs, in one place. Opens over the stage; the room keeps seeing the game.
          </p>
        </div>
        <button type="button" className="ghost host-back" onClick={() => setOverlay('none')} autoFocus>
          <Icon name="close" size={18} />
          Back to stage
        </button>
      </header>

      <div className="host-groups">
        <ControlGroup title="Music" tone="purple" controls={music} onRun={run} />
        <ControlGroup title="Lyrics" tone="pink" controls={lyricControls} onRun={run} />
        <ControlGroup title="Game" tone="blue" controls={game} onRun={run}>
          <SelectPlayer />
        </ControlGroup>
      </div>

      <div className="host-bottom">
        <NowPlaying />
        <SongLibrary />
        <section className="host-card host-card--purple host-shortcuts" aria-labelledby="keys-title">
          <h2 id="keys-title" className="host-card-title" style={{ color: 'var(--purple-light)' }}>
            <Icon name="keyboard" /> Shortcuts
          </h2>
          <dl>
            {SHORTCUTS.map((s) => (
              <div key={s.keys}>
                <dt>
                  <kbd>{s.keys}</kbd>
                </dt>
                <dd>{s.action}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

function ControlGroup({
  title,
  tone,
  controls,
  onRun,
  children,
}: {
  title: string;
  tone: Tone;
  controls: Control[];
  onRun: (c: Control) => void;
  children?: ReactNode;
}) {
  return (
    <section className={`host-card host-card--${tone}`} aria-label={`${title} controls`}>
      <h2 className="host-card-title">{title}</h2>
      {children}
      <div className="host-grid">
        {controls.map((c) => (
          <button
            key={c.label}
            type="button"
            className={`host-btn host-btn--${tone}${c.primary ? ' is-primary' : ''}`}
            disabled={!c.enabled}
            onClick={() => onRun(c)}
          >
            <Icon name={c.icon} />
            {c.label}
          </button>
        ))}
      </div>
    </section>
  );
}

function SelectPlayer() {
  const state = useGame();
  const dispatch = useDispatch();
  const id = useId();
  const round = state.round;
  const enabled = state.phase === 'playing' && round?.stage === 'guessing';
  return (
    <div className="host-field host-field--row">
      <label htmlFor={id}>
        <Icon name="user" size={18} /> Select player
      </label>
      <select
        id={id}
        className="host-select"
        disabled={!enabled}
        value={round?.selectedPlayerId ?? ''}
        onChange={(e) => dispatch({ type: 'SELECT_PLAYER', playerId: e.target.value })}
      >
        <option value="" disabled>
          {enabled ? 'Who guessed it?' : '—'}
        </option>
        {state.players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function NowPlaying() {
  const state = useGame();
  const dispatch = useDispatch();
  const { setOverlay } = useUi();
  const { elapsed, duration } = useAudioInfo();
  const [confirmReset, setConfirmReset] = useState(false);
  const pickId = useId();
  const round = state.round;
  const song = currentSong(state);
  const who = singer(state);
  const inPlay = state.phase === 'playing' && Boolean(round);
  const revealed = titleRevealed(state);
  const length = Math.max(1, (duration || song?.audio?.durationSec || 0) - (song?.clipStartSec ?? 0));
  const pickable = round ? unplayedSongs(state).filter((s) => s.id !== round.songId) : [];

  return (
    <section className="host-card host-card--purple host-now" aria-labelledby="now-title">
      <h2 id="now-title" className="host-card-title" style={{ color: 'var(--purple-light)' }}>
        Now playing
      </h2>
      {inPlay && song ? (
        <>
          <div className="host-now-title">{revealed ? song.title : 'Title hidden'}</div>
          <p className="host-note">
            {revealed ? `Song ${songNumber(state, song.id)} · revealed` : 'Hidden from the room until you confirm'}
          </p>
          <div className="progress" style={{ fontSize: 17 }}>
            <span>{formatTime(elapsed)}</span>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${Math.min(100, (elapsed / length) * 100)}%`, background: 'var(--purple)' }} />
            </div>
            <span>{formatTime(length)}</span>
          </div>
        </>
      ) : (
        <p className="host-note">{state.phase === 'finished' ? 'The game is over.' : 'Start the game from the dashboard.'}</p>
      )}
      <div className="host-stats">
        <div>
          <span>Played</span>
          <strong style={{ color: 'var(--blue-light)' }}>
            {state.playedSongIds.length} / {state.songs.length}
          </strong>
        </div>
        <div>
          <span>Singer</span>
          <strong style={{ color: 'var(--pink-light)' }}>{who?.name ?? '—'}</strong>
        </div>
      </div>

      {inPlay && pickable.length > 0 && (
        <div className="host-field">
          <label htmlFor={pickId} className="visually-hidden">
            Play a specific song next
          </label>
          <select
            id={pickId}
            className="host-select"
            value=""
            onChange={(e) => {
              if (e.target.value) dispatch({ type: 'PICK_SONG', songId: e.target.value });
            }}
          >
            <option value="">Play a specific song next…</option>
            {pickable.map((s) => (
              <option key={s.id} value={s.id}>
                {songNumber(state, s.id)} · {s.title}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="host-extras">
        <CloudButton compact />
        {state.phase !== 'setup' && (
          <button type="button" className="ghost" onClick={() => setOverlay('scoreboard')}>
            Scoreboard
          </button>
        )}
        {inPlay && (
          <button type="button" className="ghost" onClick={() => dispatch({ type: 'END_GAME' })}>
            End game
          </button>
        )}
        {confirmReset ? (
          <span className="host-confirm">
            Mark all songs unplayed?
            <button
              type="button"
              className="ghost host-danger"
              autoFocus
              onClick={() => {
                dispatch({ type: 'RESET_COLLECTION' });
                setConfirmReset(false);
              }}
            >
              Reset
            </button>
            <button type="button" className="ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" className="ghost" disabled={state.playedSongIds.length === 0} onClick={() => setConfirmReset(true)}>
            Reset collection
          </button>
        )}
      </div>
    </section>
  );
}

const ACCEPT = '.mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/x-wav';
const isAudioFile = (f: File) => /\.(mp3|m4a|wav)$/i.test(f.name);

function SongLibrary() {
  const state = useGame();
  if (state.songs.length === 0) {
    return (
      <section className="host-card host-card--blue host-library" aria-labelledby="lib-title">
        <div className="host-lib-col">
          <h2 id="lib-title" className="host-card-title" style={{ color: 'var(--blue-light)' }}>
            Song library
          </h2>
          <p className="host-note">No songs in the list. Add songs with Edit songs on the dashboard.</p>
        </div>
      </section>
    );
  }
  return <SongLibraryForm />;
}

function SongLibraryForm() {
  const state = useGame();
  const dispatch = useDispatch();
  const ids = {
    song: useId(), start: useId(), lyrics: useId(), file: useId(), lyricsFile: useId(),
    vocal: useId(), offset: useId(), offsetNote: useId(),
  };
  // Never open on the song in Stage 1: its title must stay hidden from the room.
  const [songId, setSongId] = useState(() => {
    const secret = state.phase === 'playing' && !titleRevealed(state) ? state.round?.songId : undefined;
    const choices = state.songs.filter((s) => s.id !== secret);
    return (choices.find((s) => !s.audio) ?? choices[0] ?? state.songs[0]).id;
  });
  // A deleted song falls back to the first one.
  const song = state.songs.find((s) => s.id === songId) ?? state.songs[0];

  const [file, setFile] = useState<File | null>(null);
  const [fileDuration, setFileDuration] = useState(0);
  const [vocalFile, setVocalFile] = useState<File | null>(null);
  const [vocalDuration, setVocalDuration] = useState(0);
  const [offset, setOffset] = useState('');
  const vocalInput = useRef<HTMLInputElement>(null);
  const [start, setStart] = useState('');
  const [lyricsText, setLyricsText] = useState('');
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const lyricsInput = useRef<HTMLInputElement>(null);
  const [timing, setTiming] = useState<TimerSource | null>(null);

  // Load the chosen song into the form.
  useEffect(() => {
    setFile(null);
    setFileDuration(0);
    setVocalFile(null);
    setVocalDuration(0);
    setOffset(String(song.vocalOffsetSec ?? 0));
    if (vocalInput.current) vocalInput.current.value = '';
    setStart(formatTime(song.clipStartSec));
    setLyricsText(song.lyricTimes ? toLrc(song.lyrics, song.lyricTimes) : song.lyrics.join('\n'));
    if (lyricsInput.current) lyricsInput.current.value = '';
    setMessage(null);
    if (fileInput.current) fileInput.current.value = '';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id]);

  const takeFile = async (f: File | undefined) => {
    if (!f) return;
    if (!isAudioFile(f)) {
      setMessage({ tone: 'error', text: 'Use an MP3, M4A or WAV file.' });
      return;
    }
    setFile(f);
    setMessage(null);
    setFileDuration(await readDuration(f));
  };

  const takeVocal = async (f: File | undefined) => {
    if (!f) return;
    if (!isAudioFile(f)) {
      setMessage({ tone: 'error', text: 'Use an MP3, M4A or WAV file for the vocal version.' });
      return;
    }
    setVocalFile(f);
    setMessage({ tone: 'ok', text: `Vocal version ready: ${f.name}. Press Save song.` });
    setVocalDuration(await readDuration(f));
  };

  const removeVocal = async () => {
    if (!song.vocal) return;
    forgetUrl(song.vocal.blobKey);
    await deleteAudio(song.vocal.blobKey).catch(() => {});
    dispatch({ type: 'UPDATE_SONG', songId: song.id, patch: { vocal: null, vocalOffsetSec: 0 } });
    setMessage({ tone: 'ok', text: `Removed the vocal version from song ${songNumber(state, song.id)}.` });
  };

  // Vocal sync saves as the host types (no Save song needed), so it also takes effect mid-song.
  const changeOffset = (text: string) => {
    setOffset(text);
    const sec = Number(text.replace(',', '.'));
    if (!song.vocal || vocalFile || text.trim() === '' || !Number.isFinite(sec) || Math.abs(sec) > 600) return;
    dispatch({ type: 'UPDATE_SONG', songId: song.id, patch: { vocalOffsetSec: Math.round(sec * 100) / 100 } });
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void takeFile(e.dataTransfer.files[0]);
  };

  const duration = file ? fileDuration : (song.audio?.durationSec ?? 0);

  const save = async () => {
    const clipStart = parseTime(start);
    if (clipStart === null) return setMessage({ tone: 'error', text: 'Start at must be a time like 1:05 (0:00 for the beginning).' });
    if (duration > 0 && clipStart >= duration) {
      return setMessage({ tone: 'error', text: `Start at must be before the end of the track (${formatTime(duration)}).` });
    }
    const vocalOffset = offset.trim() === '' ? 0 : Number(offset.replace(',', '.'));
    if (!Number.isFinite(vocalOffset) || Math.abs(vocalOffset) > 600) {
      return setMessage({ tone: 'error', text: 'Vocal sync must be a number of seconds, like 1.5 or -0.8.' });
    }
    const parsed = parseLyricsInput(lyricsText);
    setBusy(true);
    try {
      let audio = undefined;
      if (file) {
        const blobKey = `song-${song.id}-${Date.now()}`;
        await putAudio(blobKey, file);
        if (song.audio) {
          forgetUrl(song.audio.blobKey);
          await deleteAudio(song.audio.blobKey).catch(() => {});
        }
        audio = { blobKey, fileName: file.name, mime: file.type || 'audio/mpeg', durationSec: fileDuration };
      }
      let vocal = undefined;
      if (vocalFile) {
        const blobKey = `vocal-${song.id}-${Date.now()}`;
        await putAudio(blobKey, vocalFile);
        if (song.vocal) {
          forgetUrl(song.vocal.blobKey);
          await deleteAudio(song.vocal.blobKey).catch(() => {});
        }
        vocal = { blobKey, fileName: vocalFile.name, mime: vocalFile.type || 'audio/mpeg', durationSec: vocalDuration };
      }
      dispatch({
        type: 'UPDATE_SONG',
        songId: song.id,
        patch: {
          audio,
          vocal,
          vocalOffsetSec: Math.round(vocalOffset * 100) / 100,
          clipStartSec: clipStart,
          lyrics: parsed.lines,
          lyricTimes: parsed.times ?? null,
        },
      });
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
      setVocalFile(null);
      if (vocalInput.current) vocalInput.current.value = '';
      const lastTime = parsed.times?.[parsed.times.length - 1] ?? 0;
      setMessage(
        duration > 0 && lastTime > duration
          ? { tone: 'error', text: `Saved, but the lyrics run past the end of the track (${formatTime(duration)}). Is it the right file?` }
          : {
              tone: 'ok',
              text: `Saved song ${songNumber(state, song.id)}${[parsed.times && 'timed lyrics', (vocal || song.vocal) && 'the vocal version']
                .filter(Boolean)
                .map((x, i) => (i === 0 ? ` with ${x}` : ` and ${x}`))
                .join('')}.`,
            },
      );
    } catch {
      setMessage({ tone: 'error', text: 'Could not store the audio file in this browser. Is storage full?' });
    } finally {
      setBusy(false);
    }
  };

  const removeAudio = async () => {
    if (!song.audio) return;
    forgetUrl(song.audio.blobKey);
    await deleteAudio(song.audio.blobKey).catch(() => {});
    dispatch({ type: 'UPDATE_SONG', songId: song.id, patch: { audio: null } });
    setMessage({ tone: 'ok', text: `Removed the audio from song ${songNumber(state, song.id)}.` });
  };

  const parsedNow = parseLyricsInput(lyricsText);
  const lineCount = parsedNow.lines.length;
  const timed = Boolean(parsedNow.times);

  // Tap along with the vocal version when there is one (the singing shows where lines start), else the karaoke track.
  const timerSource: TimerSource | null = vocalFile
    ? { fileName: vocalFile.name, file: vocalFile, isVocal: true }
    : song.vocal
      ? { fileName: song.vocal.fileName, blobKey: song.vocal.blobKey, isVocal: true }
      : file
        ? { fileName: file.name, file, isVocal: false }
        : song.audio
          ? { fileName: song.audio.fileName, blobKey: song.audio.blobKey, isVocal: false }
          : null;

  const openTimer = () => {
    if (!timerSource || lineCount === 0) return;
    if (state.round?.music.status === 'playing') dispatch({ type: 'PAUSE' });
    setMessage(null);
    setTiming(timerSource);
  };

  const takeLyricsFile = async (f: File | undefined) => {
    if (!f) return;
    if (!/\.(lrc|txt)$/i.test(f.name)) {
      setMessage({ tone: 'error', text: 'Use an .lrc (timed) or .txt lyrics file.' });
      return;
    }
    setLyricsText(await f.text());
    const p = parseLyricsInput(await f.text());
    setMessage({
      tone: 'ok',
      text: p.times
        ? `Loaded ${p.lines.length} timed lines from ${f.name}. Press Save song.`
        : `Loaded ${p.lines.length} lines from ${f.name} (no timings). Press Save song.`,
    });
  };

  return (
    <section className="host-card host-card--blue host-library" aria-labelledby="lib-title">
      <div className="host-lib-col">
        <h2 id="lib-title" className="host-card-title" style={{ color: 'var(--blue-light)' }}>
          Song library
        </h2>
        <div className="host-field">
          <label htmlFor={ids.song}>Song</label>
          <select id={ids.song} className="host-select" value={song.id} onChange={(e) => setSongId(e.target.value)}>
            {state.songs.map((s) => (
              <option key={s.id} value={s.id}>
                {songNumber(state, s.id)} · {s.title}
                {s.audio ? '' : ' (no audio)'}
                {s.lyrics.length ? (s.lyricTimes ? ' (timed lyrics)' : '') : ' (no lyrics)'}
                {s.vocal ? ' (vocal)' : ''}
              </option>
            ))}
          </select>
        </div>

        <label
          htmlFor={ids.file}
          className={`host-drop${dragging ? ' is-dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <Icon name="upload" size={30} />
          {file ? (
            <span className="host-drop-main">{file.name}</span>
          ) : song.audio ? (
            <span className="host-drop-main">
              {song.audio.fileName} <span className="host-drop-hint">· replace: drop or browse</span>
            </span>
          ) : (
            <span className="host-drop-main">
              Drop the karaoke track or <u>browse</u>
            </span>
          )}
          <span className="host-drop-hint">
            Karaoke track (no singing) · MP3, M4A or WAV{duration > 0 ? ` · ${formatTime(duration)} long` : ''}
          </span>
          <input
            ref={fileInput}
            id={ids.file}
            type="file"
            accept={ACCEPT}
            className="visually-hidden"
            onChange={(e) => void takeFile(e.target.files?.[0])}
          />
        </label>

        <div className="host-vocal">
          <label htmlFor={ids.vocal} className="host-vocal-attach">
            <Icon name="mic" size={20} />
            <span className="host-vocal-text">
              <strong>Vocal version (with singing)</strong>
              <span>
                {vocalFile
                  ? `${vocalFile.name} · press Save song`
                  : song.vocal
                    ? `${song.vocal.fileName} · replace`
                    : 'Plays while the lyrics show · optional'}
              </span>
            </span>
            <input
              ref={vocalInput}
              id={ids.vocal}
              type="file"
              accept={ACCEPT}
              className="visually-hidden"
              onChange={(e) => void takeVocal(e.target.files?.[0])}
            />
          </label>
          {song.vocal && !vocalFile && (
            <button type="button" className="ghost host-remove" onClick={() => void removeVocal()} aria-label={`Remove the vocal version from song ${songNumber(state, song.id)}`}>
              <Icon name="trash" size={18} />
            </button>
          )}
        </div>

        <div className={`host-clip${song.vocal || vocalFile ? ' host-clip--vocal' : ''}`}>
          <div className="host-field">
            <label htmlFor={ids.start}>Start at (m:ss)</label>
            <input id={ids.start} className="host-input" value={start} onChange={(e) => setStart(e.target.value)} inputMode="decimal" />
          </div>
          {(song.vocal || vocalFile) && (
            <div className="host-field">
              <label htmlFor={ids.offset} title="Seconds the karaoke track runs ahead of the vocal version">
                Vocal sync (sec)
              </label>
              <input
                id={ids.offset}
                className="host-input"
                type="number"
                step={0.1}
                value={offset}
                onChange={(e) => changeOffset(e.target.value)}
                aria-describedby={ids.offsetNote}
              />
            </div>
          )}
          {song.audio && !file && (
            <button type="button" className="ghost host-remove" onClick={() => void removeAudio()} aria-label={`Remove audio from song ${songNumber(state, song.id)}`}>
              <Icon name="trash" size={18} />
            </button>
          )}
        </div>
        {(song.vocal || vocalFile) && (
          <p id={ids.offsetNote} className="host-note host-note--small">
            {song.vocal && !vocalFile ? 'Vocal sync saves as you type, and works mid-song.' : 'Vocal sync is saved with Save song.'}
          </p>
        )}
      </div>

      <div className="host-lib-col">
        <div className="host-field host-field--grow">
          <label htmlFor={ids.lyrics}>Authorized lyrics · one line per row</label>
          <div className="host-lyrics-file">
            <label htmlFor={ids.lyricsFile} className="host-attach">
              <Icon name="upload" size={18} />
              Attach lyrics file
              <input
                ref={lyricsInput}
                id={ids.lyricsFile}
                type="file"
                accept=".lrc,.txt,text/plain"
                className="visually-hidden"
                onChange={(e) => void takeLyricsFile(e.target.files?.[0])}
              />
            </label>
            <button
              type="button"
              className="host-attach host-time"
              disabled={!timerSource || lineCount === 0}
              title={!timerSource ? 'Add the karaoke track or the vocal version first' : lineCount === 0 ? 'Paste the lyrics first' : undefined}
              onClick={openTimer}
            >
              <Icon name="play" size={18} />
              Time lyrics
            </button>
            <span className={`host-lyrics-mode${timed ? ' is-timed' : ''}`}>
              {lineCount === 0
                ? '.lrc keeps lines in time with the music'
                : timed
                  ? `Timed · ${lineCount} lines follow the music`
                  : `${lineCount} lines · you move the line`}
            </span>
          </div>
          <textarea
            id={ids.lyrics}
            className="host-textarea"
            placeholder={'Paste the lyrics you have the rights to use…\nTimed lines work too: [00:12.50] first line'}
            value={lyricsText}
            onChange={(e) => setLyricsText(e.target.value)}
          />
        </div>
        <p className={`host-msg${message ? ` host-msg--${message.tone}` : ''}`} role="status" aria-live="polite">
          {message?.text ?? ''}
        </p>
        <button type="button" className="cta cta--blue host-save" disabled={busy} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Save song'}
        </button>
      </div>
      {timing && (
        <LyricsTimer
          lines={parsedNow.lines}
          source={timing}
          toKaraokeSec={timing.isVocal ? Number(offset) || 0 : 0}
          onClose={() => setTiming(null)}
          onUse={(times) => {
            setLyricsText(toLrc(parsedNow.lines, times));
            setTiming(null);
            setMessage({ tone: 'ok', text: `Timed ${times.length} lines. Press Save song to keep them.` });
          }}
        />
      )}
    </section>
  );
}
