import { describe, expect, it } from 'vitest';
import { canStartGame, createInitialState, reducer, validatePlayerName, type Action } from './reducer';
import { loadState, saveState } from './persist';
import type { GameState } from './types';

const run = (actions: Action[], start: GameState = createInitialState()) => actions.reduce(reducer, start);
const add = (name: string, id = name): Action => ({ type: 'ADD_PLAYER', id, name });

describe('song collection', () => {
  it('ships the 20 titles in order with no lyrics or audio', () => {
    const s = createInitialState();
    expect(s.songs).toHaveLength(20);
    expect(s.songs[0]).toMatchObject({ id: '01', title: 'I Want It That Way', clipLengthSec: 30 });
    expect(s.songs[19]).toMatchObject({ id: '20', title: 'No One' });
    expect(s.songs.every((x) => x.lyrics.length === 0 && !x.audio)).toBe(true);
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
    const played = base.songs.slice(0, 19).map((x) => x.id);
    const s = reducer({ ...base, playedSongIds: played }, { type: 'START_GAME', rand: 0.99 });
    expect(s.phase).toBe('playing');
    expect(s.round).toMatchObject({ songId: '20', stage: 'guessing', number: 20, pointsAwarded: 0 });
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
  it('round-trips state and keeps titles fixed', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const s = run([add('Bea')]);
    const tampered = { ...s, songs: s.songs.map((x) => (x.id === '01' ? { ...x, title: 'Changed', lyrics: ['line'] } : x)) };
    saveState(tampered, storage);
    const loaded = loadState(storage);
    expect(loaded.players[0].name).toBe('Bea');
    expect(loaded.songs[0]).toMatchObject({ title: 'I Want It That Way', lyrics: ['line'] });
  });

  it('falls back to a fresh game on corrupt data', () => {
    expect(loadState({ getItem: () => '{not json' }).players).toEqual([]);
  });
});
