import { describe, expect, it } from 'vitest';
import { canDeleteSong, canStartGame, createInitialState, reducer, songNumber, validatePlayerName, validateSongTitle, type Action } from './reducer';
import { loadState, saveState, upgradeLegacyList } from './persist';
import { DEFAULT_TITLES, LEGACY_DEFAULT_TITLES } from '../data/songs';
import type { GameState } from './types';

const run = (actions: Action[], start: GameState = createInitialState()) => actions.reduce(reducer, start);
const add = (name: string, id = name): Action => ({ type: 'ADD_PLAYER', id, name });

describe('song collection', () => {
  it('ships the 21 titles in order with no lyrics or audio', () => {
    const s = createInitialState();
    expect(s.songs).toHaveLength(21);
    expect(s.songs[0]).toMatchObject({ id: '01', title: 'I Want It That Way', clipLengthSec: 30 });
    expect(s.songs[13]).toMatchObject({ id: '14', title: 'Alone' });
    expect(s.songs[19]).toMatchObject({ id: '20', title: 'No one' });
    expect(s.songs[20]).toMatchObject({ id: '21', title: 'Bleeding Love' });
    expect(s.songs.every((x) => x.lyrics.length === 0 && !x.audio)).toBe(true);
  });
});

describe('editing the song list', () => {
  it('adds a song at the end with default settings', () => {
    const s = run([{ type: 'ADD_SONG', id: 'x1', title: '  Dancing Queen  ' }]);
    expect(s.songs).toHaveLength(22);
    expect(s.songs[21]).toEqual({ id: 'x1', title: 'Dancing Queen', clipStartSec: 0, clipLengthSec: 30, lyrics: [] });
    expect(songNumber(s, 'x1')).toBe('22');
  });

  it('rejects empty, too long and duplicate titles (case-insensitive)', () => {
    const s = createInitialState();
    expect(validateSongTitle(s, '   ')).toMatch(/Type a song title/);
    expect(validateSongTitle(s, 'x'.repeat(81))).toMatch(/80 characters/);
    expect(validateSongTitle(s, 'wonderwall')).toMatch(/already in the list/);
    expect(validateSongTitle(s, 'Wonderwall', '04')).toBeNull();
    expect(run([{ type: 'ADD_SONG', id: 'x', title: 'WONDERWALL' }]).songs).toHaveLength(21);
    expect(run([{ type: 'RENAME_SONG', songId: '01', title: 'Torn' }]).songs[0].title).toBe('I Want It That Way');
  });

  it('renames a song and keeps its uploads', () => {
    const s = run([
      { type: 'UPDATE_SONG', songId: '03', patch: { lyrics: ['a', 'b'] } },
      { type: 'RENAME_SONG', songId: '03', title: 'Boulevard' },
    ]);
    expect(s.songs[2]).toMatchObject({ id: '03', title: 'Boulevard', lyrics: ['a', 'b'] });
  });

  it('deletes a song and forgets it was played; numbers close up', () => {
    let s = run([add('Bea'), { type: 'SELECT_MANUAL_SONG', songId: '02' }]);
    s = { ...s, playedSongIds: ['01'], history: ['01'] };
    s = run([{ type: 'DELETE_SONG', songId: '01' }, { type: 'DELETE_SONG', songId: '02' }], s);
    expect(s.songs).toHaveLength(19);
    expect(s.playedSongIds).toEqual([]);
    expect(s.history).toEqual([]);
    expect(s.manualSongId).toBeUndefined();
    expect(songNumber(s, '03')).toBe('01');
  });

  it("won't delete the song on stage, and can't start with no songs", () => {
    const playing = run([add('Bea'), { type: 'SET_SELECTION_MODE', mode: 'manual' }, { type: 'START_GAME', rand: 0 }]);
    const id = playing.round!.songId;
    expect(canDeleteSong(playing, id)).toBe(false);
    expect(run([{ type: 'DELETE_SONG', songId: id }], playing).songs).toHaveLength(21);
    const empty = run(createInitialState().songs.map((x) => ({ type: 'DELETE_SONG', songId: x.id }) as Action), run([add('Bea')]));
    expect(empty.songs).toHaveLength(0);
    expect(canStartGame(empty)).toBe(false);
  });
});

describe('vocal version', () => {
  const vocal = { blobKey: 'v1', fileName: 'v.mp3', mime: 'audio/mpeg', durationSec: 200 };
  it('attaches, keeps and removes a vocal version with its sync offset', () => {
    let s = run([{ type: 'UPDATE_SONG', songId: '01', patch: { vocal, vocalOffsetSec: 1.5 } }]);
    expect(s.songs[0]).toMatchObject({ vocal, vocalOffsetSec: 1.5 });
    s = run([{ type: 'UPDATE_SONG', songId: '01', patch: { lyrics: ['a'] } }], s);
    expect(s.songs[0].vocal).toEqual(vocal);
    s = run([{ type: 'UPDATE_SONG', songId: '01', patch: { vocal: null, vocalOffsetSec: 0 } }], s);
    expect(s.songs[0].vocal).toBeUndefined();
    expect('vocalOffsetSec' in s.songs[0]).toBe(false);
  });

  it('survives a save and reload', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    saveState(run([{ type: 'UPDATE_SONG', songId: '02', patch: { vocal, vocalOffsetSec: -0.8 } }]), storage);
    expect(loadState(storage).songs[1]).toMatchObject({ vocal, vocalOffsetSec: -0.8 });
  });
});

describe('players', () => {
  it('adds trimmed names with rotating colors', () => {
    const s = run([add('  Bea '), add('Joey'), add('Mika'), add('Paolo')]);
    expect(s.players.map((p) => p.name)).toEqual(['Bea', 'Joey', 'Mika', 'Paolo']);
    expect(s.players.map((p) => p.colorIndex)).toEqual([0, 1, 2, 0]);
    expect(s.players.every((p) => p.score === 0)).toBe(true);
  });

  it('rejects empty and duplicate (case-insensitive) names', () => {
    const s = run([add('Bea'), add('   ', 'x'), add('bEA', 'y')]);
    expect(s.players).toHaveLength(1);
    expect(validatePlayerName(s, ' ')).toMatch(/name/i);
    expect(validatePlayerName(s, 'BEA')).toMatch(/already/);
    expect(validatePlayerName(s, 'Joey')).toBeNull();
  });

  it('keeps the color rotation going after a removal', () => {
    const s = run([add('A'), add('B'), { type: 'REMOVE_PLAYER', id: 'B' }, add('C')]);
    expect(s.players.map((p) => [p.name, p.colorIndex])).toEqual([['A', 0], ['C', 1]]);
  });
});

describe('starting the game', () => {
  it('is disabled with no players', () => {
    const s = createInitialState();
    expect(canStartGame(s)).toBe(false);
    expect(reducer(s, { type: 'START_GAME', rand: 0 })).toBe(s);
  });

  it('random mode picks from unplayed songs only', () => {
    const base = run([add('Bea')]);
    const played = base.songs.slice(0, 20).map((x) => x.id);
    const s = reducer({ ...base, playedSongIds: played }, { type: 'START_GAME', rand: 0.99 });
    expect(s.phase).toBe('playing');
    expect(s.round).toMatchObject({ songId: '21', stage: 'guessing', number: 21, pointsAwarded: 0 });
  });

  it('random mode uses rand to choose uniformly', () => {
    const base = run([add('Bea')]);
    expect(reducer(base, { type: 'START_GAME', rand: 0 }).round?.songId).toBe('01');
    expect(reducer(base, { type: 'START_GAME', rand: 0.5 }).round?.songId).toBe('11');
  });

  it('manual mode starts on the picked unplayed song', () => {
    const s = run([add('Bea'), { type: 'SET_SELECTION_MODE', mode: 'manual' }, { type: 'SELECT_MANUAL_SONG', songId: '07' }, { type: 'START_GAME', rand: 0 }]);
    expect(s.round?.songId).toBe('07');
  });

  it('manual mode cannot pick a played song', () => {
    const base = { ...run([add('Bea'), { type: 'SET_SELECTION_MODE', mode: 'manual' }]), playedSongIds: ['03'] };
    expect(reducer(base, { type: 'SELECT_MANUAL_SONG', songId: '03' }).manualSongId).toBeUndefined();
  });

  it('cannot start when all 20 are played, until the collection is reset', () => {
    const base = run([add('Bea')]);
    const full = { ...base, playedSongIds: base.songs.map((x) => x.id) };
    expect(canStartGame(full)).toBe(false);
    const reset = reducer(full, { type: 'RESET_COLLECTION' });
    expect(reset.playedSongIds).toEqual([]);
    expect(canStartGame(reset)).toBe(true);
  });

  it('locks the player list once the game has started', () => {
    const s = run([add('Bea'), { type: 'START_GAME', rand: 0 }, add('Joey'), { type: 'REMOVE_PLAYER', id: 'Bea' }]);
    expect(s.players.map((p) => p.name)).toEqual(['Bea']);
  });
});

describe('persistence', () => {
  it("round-trips state, including the host's own song list", () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const s = run([
      add('Bea'),
      { type: 'RENAME_SONG', songId: '01', title: 'Changed' },
      { type: 'DELETE_SONG', songId: '02' },
      { type: 'ADD_SONG', id: 'new1', title: 'Brand New' },
      { type: 'UPDATE_SONG', songId: '01', patch: { lyrics: ['line'] } },
    ]);
    saveState(s, storage);
    const loaded = loadState(storage);
    expect(loaded.players[0].name).toBe('Bea');
    expect(loaded.songs).toHaveLength(21);
    expect(loaded.songs[0]).toMatchObject({ id: '01', title: 'Changed', lyrics: ['line'] });
    expect(loaded.songs.some((x) => x.id === '02')).toBe(false);
    expect(loaded.songs[20]).toMatchObject({ id: 'new1', title: 'Brand New', clipLengthSec: 30, lyrics: [] });
  });

  it('drops played/history entries and rounds for songs that no longer exist', () => {
    const fresh = createInitialState();
    const saved = { ...fresh, songs: fresh.songs.slice(1), playedSongIds: ['01', '03'], history: ['01', '03'], manualSongId: '01' };
    const mem = new Map([['gtss.state.v1', JSON.stringify(saved)]]);
    const loaded = loadState({ getItem: (k: string) => mem.get(k) ?? null });
    expect(loaded.playedSongIds).toEqual(['03']);
    expect(loaded.history).toEqual(['03']);
    expect(loaded.manualSongId).toBeUndefined();
  });

  it('moves an unedited first-version list to the new default list, keeping uploads', () => {
    const legacy = LEGACY_DEFAULT_TITLES.map((title, i) => ({
      id: String(i + 1).padStart(2, '0'), title, clipStartSec: 0, clipLengthSec: 30, lyrics: i === 0 ? ['mine'] : [],
    }));
    const mem = new Map([['gtss.state.v1', JSON.stringify({ ...createInitialState(), songs: legacy, playedSongIds: ['03'] })]]);
    const loaded = loadState({ getItem: (k: string) => mem.get(k) ?? null });
    expect(loaded.songs.map((x) => x.title)).toEqual([...DEFAULT_TITLES]);
    expect(loaded.songs[0].lyrics).toEqual(['mine']);
    expect(loaded.songs[20].id).toBe('21');
    expect(loaded.playedSongIds).toEqual(['03']);
  });

  it('keeps a song with uploads under its old title, and leaves edited lists alone', () => {
    const legacy = LEGACY_DEFAULT_TITLES.map((title, i) => ({
      id: String(i + 1).padStart(2, '0'), title, clipStartSec: 0, clipLengthSec: 30, lyrics: i === 13 ? ['x'] : [],
    }));
    expect(upgradeLegacyList(legacy)[13].title).toBe('Somebody That I Used to Know');
    const edited = legacy.map((x, i) => (i === 1 ? { ...x, title: 'My Song' } : x));
    expect(upgradeLegacyList(edited)).toBe(edited);
  });

  it('falls back to a fresh game on corrupt data', () => {
    expect(loadState({ getItem: () => '{not json' }).players).toEqual([]);
  });
});
