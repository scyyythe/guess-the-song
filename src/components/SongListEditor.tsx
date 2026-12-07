import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useDispatch, useGame } from '../app/GameContext';
import { deleteAudio, forgetUrl } from '../app/audioStore';
import { canDeleteSong, MAX_SONG_TITLE_LENGTH, MAX_SONGS, songNumber, validateSongTitle } from '../app/reducer';
import type { Song } from '../app/types';
import { Icon } from './Icon';
import { AUDIO_ACCEPT, ImportAudio } from './ImportAudio';
import './SongListEditor.css';

const newSongId = () => `song-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Dialog where the host adds, renames and deletes songs in the collection. */
export function SongListEditor({ onClose }: { onClose: () => void }) {
  const state = useGame();
  const dispatch = useDispatch();
  const addId = useId();
  const [newTitle, setNewTitle] = useState('');
  const [addError, setAddError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const listEnd = useRef<HTMLDivElement>(null);
  const importId = useId();
  const [importing, setImporting] = useState<File[] | null>(null);
  const full = state.songs.length >= MAX_SONGS;

  // Esc closes the dialog wherever focus is (the dialog also blocks the game's shortcuts).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  function add(e: FormEvent) {
    e.preventDefault();
    const err = full ? `The list holds up to ${MAX_SONGS} songs.` : validateSongTitle(state, newTitle);
    setAddError(err ?? undefined);
    if (err) return;
    dispatch({ type: 'ADD_SONG', id: newSongId(), title: newTitle });
    setNotice(`Added "${newTitle.trim()}" as song ${String(state.songs.length + 1).padStart(2, '0')}. Upload its audio in the song library.`);
    setNewTitle('');
    requestAnimationFrame(() => listEnd.current?.scrollIntoView({ block: 'nearest' }));
  }

  return (
    <div className="songs-backdrop" data-blocks-shortcuts>
      <div className="songs-dialog" role="dialog" aria-modal="true" aria-labelledby="songs-edit-title">
        <div className="songs-head">
          <div>
            <h2 id="songs-edit-title" className="songs-title">
              {importing ? 'Import audio files' : 'Edit song list'}
            </h2>
            {!importing && (
              <p className="songs-sub">
                {state.songs.length} song{state.songs.length === 1 ? '' : 's'} · Rename a title, delete a song, add a new one, or import many audio files at once.
              </p>
            )}
          </div>
          <div className="songs-head-actions">
            {!importing && (
              <label htmlFor={importId} className="btn btn--secondary songs-import-btn">
                <Icon name="upload" size={20} />
                Import audio files
                <input
                  id={importId}
                  type="file"
                  multiple
                  accept={AUDIO_ACCEPT}
                  className="visually-hidden"
                  onChange={(e) => {
                    const picked = Array.from(e.target.files ?? []);
                    e.target.value = '';
                    if (picked.length) {
                      setNotice(undefined);
                      setImporting(picked);
                    }
                  }}
                />
              </label>
            )}
            <button type="button" className="ghost songs-close" onClick={onClose}>
              <Icon name="close" size={18} />
              Done
            </button>
          </div>
        </div>

        {importing ? (
          <ImportAudio
            files={importing}
            onCancel={() => setImporting(null)}
            onDone={(summary) => {
              setImporting(null);
              setNotice(summary);
            }}
          />
        ) : (
          <>

        <ol className="songs-list" aria-label="Songs">
          {state.songs.map((song) => (
            <SongRow
              key={song.id}
              song={song}
              number={songNumber(state, song.id)}
              onNotice={(text) => {
                setAddError(undefined);
                setNotice(text);
              }}
            />
          ))}
          {state.songs.length === 0 && <li className="songs-empty">No songs yet. Add the first one below.</li>}
        </ol>
        <div ref={listEnd} />

        <form className="songs-add" onSubmit={add} noValidate>
          <label htmlFor={addId} className="songs-add-label">
            Add a song
          </label>
          <div className="songs-add-row">
            <input
              id={addId}
              className="songs-input"
              placeholder="Song title"
              maxLength={MAX_SONG_TITLE_LENGTH}
              value={newTitle}
              disabled={full}
              onChange={(e) => {
                setNewTitle(e.target.value);
                setAddError(undefined);
              }}
              aria-describedby={addError ? `${addId}-err` : undefined}
              autoFocus
            />
            <button type="submit" className="cta cta--blue songs-add-btn" disabled={full}>
              <Icon name="plus" size={20} />
              Add song
            </button>
          </div>
          {addError && (
            <p id={`${addId}-err`} className="songs-error" role="alert">
              {addError}
            </p>
          )}
          {notice && !addError && (
            <p className="songs-notice" role="status">
              {notice}
            </p>
          )}
        </form>
          </>
        )}
      </div>
    </div>
  );
}

function SongRow({ song, number, onNotice }: { song: Song; number: string; onNotice: (text: string) => void }) {
  const state = useGame();
  const dispatch = useDispatch();
  const inputId = useId();
  const [title, setTitle] = useState(song.title);
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const deletable = canDeleteSong(state, song.id);
  const played = state.playedSongIds.includes(song.id);

  useEffect(() => setTitle(song.title), [song.title]);

  function save() {
    if (title.trim() === song.title) {
      setTitle(song.title);
      setError(undefined);
      return;
    }
    const err = validateSongTitle(state, title, song.id);
    setError(err ?? undefined);
    if (err) return;
    dispatch({ type: 'RENAME_SONG', songId: song.id, title });
    onNotice(`Renamed song ${number} to "${title.trim()}".`);
  }

  async function remove() {
    dispatch({ type: 'DELETE_SONG', songId: song.id });
    onNotice(`Deleted "${song.title}".`);
    for (const file of [song.audio, song.vocal]) {
      if (!file) continue;
      forgetUrl(file.blobKey);
      await deleteAudio(file.blobKey).catch(() => {});
    }
  }

  return (
    <li className={`songs-row${error ? ' has-error' : ''}`}>
      <span className="songs-num" aria-hidden="true">
        {number}
      </span>
      <div className="songs-field">
        <label htmlFor={inputId} className="visually-hidden">
          Title of song {number}
        </label>
        <input
          id={inputId}
          className="songs-input"
          value={title}
          maxLength={MAX_SONG_TITLE_LENGTH}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(undefined);
          }}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              save();
            }
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-err` : undefined}
        />
        {error && (
          <span id={`${inputId}-err`} className="songs-error" role="alert">
            {error}
          </span>
        )}
      </div>
      <span className="songs-tags">
        {played && <span className="songs-tag">Played</span>}
        {song.audio && <span className="songs-tag songs-tag--audio">Audio</span>}
        {song.vocal && <span className="songs-tag songs-tag--vocal">Vocal</span>}
        {song.lyrics.length > 0 && <span className="songs-tag songs-tag--lyrics">Lyrics</span>}
      </span>
      {confirming ? (
        <span className="songs-confirm">
          Delete{song.audio || song.vocal ? ' with its audio' : ''}?
          <button type="button" className="ghost songs-danger" autoFocus onClick={() => void remove()}>
            Delete
          </button>
          <button type="button" className="ghost" onClick={() => setConfirming(false)}>
            Keep
          </button>
        </span>
      ) : (
        <button
          type="button"
          className="ghost songs-delete"
          disabled={!deletable}
          title={deletable ? undefined : 'This song is on stage now'}
          aria-label={`Delete song ${number}`}
          onClick={() => setConfirming(true)}
        >
          <Icon name="trash" size={20} />
        </button>
      )}
    </li>
  );
}
