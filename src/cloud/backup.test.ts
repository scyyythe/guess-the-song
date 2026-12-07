import { describe, expect, it } from 'vitest';
import { createInitialState } from '../app/reducer';
import { normalizeState } from '../app/persist';
import { audioFiles, backupShape, isBlank } from './backup';

describe('cloud backup helpers', () => {
  it('treats a fresh game as blank and anything the host added as not blank', () => {
    const fresh = createInitialState();
    expect(isBlank(fresh)).toBe(true);
    expect(isBlank({ ...fresh, players: [{ id: 'a', name: 'Bea', colorIndex: 0, score: 0, guessed: 0, sung: 0 }] })).toBe(false);
    const songs = fresh.songs.map((s, i) => (i === 0 ? { ...s, lyrics: ['line'] } : s));
    expect(isBlank({ ...fresh, songs })).toBe(false);
    expect(isBlank({ ...fresh, songs: fresh.songs.slice(1) })).toBe(false);
    expect(isBlank({ ...fresh, songs: fresh.songs.map((s, i) => (i ? s : { ...s, title: 'Mine' })) })).toBe(false);
  });

  it('leaves playback status out of the backup', () => {
    const fresh = createInitialState();
    const playing = {
      ...fresh,
      phase: 'playing' as const,
      round: {
        number: 1, songId: '01', stage: 'guessing' as const, pendingPoints: 1, pointsAwarded: 0,
        lyrics: { panelVisible: true, currentLine: 0, hiddenLines: [] },
        music: { status: 'playing' as const, cue: 4 },
      },
    };
    expect(backupShape(playing).round?.music).toEqual({ status: 'stopped', cue: 0 });
    expect(backupShape(fresh)).toBe(fresh);
  });

  it('lists the audio files a game refers to', () => {
    const fresh = createInitialState();
    const songs = fresh.songs.map((s, i) => (i === 2 ? { ...s, audio: { blobKey: 'k3', fileName: 'a.mp3', mime: 'audio/mpeg', durationSec: 9 } } : s));
    expect([...audioFiles({ ...fresh, songs })]).toEqual([['k3', 'audio/mpeg']]);
    const withVocal = songs.map((s, i) => (i === 2 ? { ...s, vocal: { blobKey: 'v3', fileName: 'v.m4a', mime: 'audio/mp4', durationSec: 9 } } : s));
    expect([...audioFiles({ ...fresh, songs: withVocal })]).toEqual([['k3', 'audio/mpeg'], ['v3', 'audio/mp4']]);
  });

  it("restores the host's song list as saved", () => {
    const fresh = createInitialState();
    const restored = normalizeState({ ...fresh, songs: [{ ...fresh.songs[0], title: 'Changed' }] });
    expect(restored.songs).toEqual([{ ...fresh.songs[0], title: 'Changed' }]);
    expect(normalizeState({ ...fresh, songs: undefined }).songs).toHaveLength(21);
    expect(normalizeState(null)).toEqual(fresh);
  });
});
