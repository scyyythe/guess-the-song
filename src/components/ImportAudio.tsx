import { useState } from 'react';
import { useDispatch, useGame } from '../app/GameContext';
import { deleteAudio, forgetUrl, putAudio, readDuration } from '../app/audioStore';
import { matchFiles, suggestTitle } from '../app/importMatch';
import { MAX_SONG_TITLE_LENGTH, MAX_SONGS, songNumber, validateSongTitle } from '../app/reducer';
import { Icon } from './Icon';

const NEW = 'new';
const SKIP = 'skip';

type Row = { file: File; choice: string; newTitle: string };

export const AUDIO_ACCEPT = '.mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/x-wav';
const isAudioFile = (f: File) => /\.(mp3|m4a|wav)$/i.test(f.name);

const newSongId = () => `song-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Takes many audio files at once, matches each to a song by its file name, and lets the host review before importing. */
export function ImportAudio({ files, onDone, onCancel }: { files: File[]; onDone: (summary: string) => void; onCancel: () => void }) {
  const state = useGame();
  const dispatch = useDispatch();
  const audioFiles = files.filter(isAudioFile);
  const ignored = files.length - audioFiles.length;
  const [rows, setRows] = useState<Row[]>(() => {
    const matches = matchFiles(
      audioFiles.map((f) => f.name),
      state.songs,
    );
    return audioFiles.map((file, i) => ({ file, choice: matches[i] ?? NEW, newTitle: suggestTitle(file.name) }));
  });
  const [progress, setProgress] = useState<string>();
  /** Karaoke tracks (no singing) fill each song's main audio; vocal versions fill the optional vocal track. */
  const [kind, setKind] = useState<'karaoke' | 'vocal'>('karaoke');
  const slot = kind === 'vocal' ? 'vocal' : 'audio';

  const update = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  // ----- checks before importing -----
  const counts = new Map<string, number>();
  for (const r of rows) if (r.choice !== NEW && r.choice !== SKIP) counts.set(r.choice, (counts.get(r.choice) ?? 0) + 1);
  const newTitles = rows.filter((r) => r.choice === NEW).map((r) => r.newTitle.trim().toLowerCase());
  const problems = rows.map((r) => {
    if (r.choice === SKIP) return null;
    if (r.choice === NEW) {
      const err = validateSongTitle(state, r.newTitle);
      if (err) return err;
      if (newTitles.filter((t) => t === r.newTitle.trim().toLowerCase()).length > 1) return 'Two new songs have this title.';
      return null;
    }
    return (counts.get(r.choice) ?? 0) > 1 ? 'Another file goes to this song too.' : null;
  });
  const used = rows.filter((r) => r.choice !== SKIP);
  const adding = rows.filter((r) => r.choice === NEW).length;
  const tooMany = state.songs.length + adding > MAX_SONGS;
  const blocked = problems.some(Boolean) || used.length === 0 || tooMany || Boolean(progress);

  async function run() {
    let done = 0;
    let added = 0;
    let replaced = 0;
    for (const r of rows) {
      if (r.choice === SKIP) continue;
      setProgress(`Importing ${done + 1} of ${used.length}: ${r.file.name}`);
      let songId = r.choice;
      if (songId === NEW) {
        songId = newSongId();
        dispatch({ type: 'ADD_SONG', id: songId, title: r.newTitle });
        added++;
      }
      const old = state.songs.find((s) => s.id === songId)?.[slot];
      const blobKey = `${kind === 'vocal' ? 'vocal' : 'song'}-${songId}-${Date.now()}-${done}`;
      const durationSec = await readDuration(r.file);
      await putAudio(blobKey, r.file);
      if (old) {
        replaced++;
        forgetUrl(old.blobKey);
        await deleteAudio(old.blobKey).catch(() => {});
      }
      dispatch({
        type: 'UPDATE_SONG',
        songId,
        patch: { [slot]: { blobKey, fileName: r.file.name, mime: r.file.type || 'audio/mpeg', durationSec } },
      });
      done++;
    }
    const parts = [`Imported ${done} ${kind === 'vocal' ? 'vocal version' : 'karaoke track'}${done === 1 ? '' : 's'}`];
    if (added) parts.push(`${added} as new song${added === 1 ? '' : 's'}`);
    if (replaced) parts.push(`${replaced} replacing older audio`);
    onDone(
      `${parts.join(', ')}. ${kind === 'vocal' ? "Check each song's vocal sync in the song library." : "Set a song's start point in the song library if it shouldn't play from 0:00."}`,
    );
  }

  return (
    <div className="import">
      <p className="songs-sub">
        {rows.length} audio file{rows.length === 1 ? '' : 's'} · Each file is matched to a song by its name. Check the matches, then import.
        {ignored > 0 && ` ${ignored} file${ignored === 1 ? ' was' : 's were'} skipped (only MP3, M4A and WAV).`}
      </p>
      <div className="import-kind" role="radiogroup" aria-label="These files are">
        <span>These files are:</span>
        {(
          [
            ['karaoke', 'Karaoke tracks (no singing)'],
            ['vocal', 'Vocal versions (with singing)'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={kind === value}
            className={`import-kind-btn${kind === value ? ' is-on' : ''}`}
            onClick={() => setKind(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <ol className="songs-list import-list" aria-label="Files to import">
        {rows.map((r, i) => {
          const selectId = `import-${i}`;
          const problem = problems[i];
          return (
            <li key={i} className={`import-row${problem ? ' has-error' : ''}${r.choice === SKIP ? ' is-skipped' : ''}`}>
              <span className="import-file" title={r.file.name}>
                <Icon name="music" size={18} />
                <span>{r.file.name}</span>
              </span>
              <label htmlFor={selectId} className="visually-hidden">
                Song for {r.file.name}
              </label>
              <select
                id={selectId}
                className="songs-input import-select"
                value={r.choice}
                onChange={(e) => update(i, { choice: e.target.value })}
              >
                {state.songs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {songNumber(state, s.id)} · {s.title}
                    {s[slot] ? ` (replace ${kind === 'vocal' ? 'vocal' : 'audio'})` : ''}
                  </option>
                ))}
                <option value={NEW}>+ Add as a new song</option>
                <option value={SKIP}>Skip this file</option>
              </select>
              {r.choice === NEW && (
                <>
                  <label htmlFor={`${selectId}-title`} className="visually-hidden">
                    New song title for {r.file.name}
                  </label>
                  <input
                    id={`${selectId}-title`}
                    className="songs-input import-title"
                    value={r.newTitle}
                    maxLength={MAX_SONG_TITLE_LENGTH}
                    placeholder="New song title"
                    onChange={(e) => update(i, { newTitle: e.target.value })}
                  />
                </>
              )}
              {problem && (
                <span className="songs-error import-problem" role="alert">
                  {problem}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="import-actions">
        {progress ? (
          <p className="songs-notice" role="status">
            {progress}
          </p>
        ) : (
          tooMany && (
            <p className="songs-error" role="alert">
              The list holds up to {MAX_SONGS} songs.
            </p>
          )
        )}
        <button type="button" className="ghost" onClick={onCancel} disabled={Boolean(progress)}>
          Cancel
        </button>
        <button type="button" className="cta cta--blue songs-add-btn" disabled={blocked} onClick={() => void run()}>
          <Icon name="upload" size={20} />
          Import {used.length} file{used.length === 1 ? '' : 's'}
        </button>
      </div>
    </div>
  );
}
