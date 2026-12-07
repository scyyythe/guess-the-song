import { describe, expect, it } from 'vitest';
import { createInitialState, leaders, reducer, type Action } from './reducer';
import { loadState, saveState } from './persist';
import type { GameState } from './types';

const run = (start: GameState, actions: Action[]) => actions.reduce(reducer, start);
const audio = { blobKey: 'k', fileName: 'a.mp3', mime: 'audio/mpeg', durationSec: 200 };

/** Two players, song 01 has audio + 5 lyric lines, game started on song 01. */
function started(): GameState {
  let s = createInitialState();
  s = run(s, [
    { type: 'ADD_PLAYER', id: 'bea', name: 'Bea' },
    { type: 'ADD_PLAYER', id: 'joey', name: 'Joey' },
    { type: 'UPDATE_SONG', songId: '01', patch: { audio, lyrics: ['l0', 'l1', 'l2', 'l3', 'l4'] } },
    { type: 'START_GAME', rand: 0 },
  ]);
  return s;
}
const confirmed = () => run(started(), [{ type: 'SELECT_PLAYER', playerId: 'bea' }, { type: 'CONFIRM_ANSWER' }]);
const singing = () => reducer(confirmed(), { type: 'START_SINGING' });

describe('music controls', () => {
  it('play / pause / resume / stop / replay', () => {
    let s = reducer(started(), { type: 'PLAY' });
    expect(s.round!.music).toEqual({ status: 'playing', cue: 1 });
    s = reducer(s, { type: 'PAUSE' });
    expect(s.round!.music).toEqual({ status: 'paused', cue: 1 });
    s = reducer(s, { type: 'RESUME' });
    expect(s.round!.music).toEqual({ status: 'playing', cue: 1 });
    s = reducer(s, { type: 'STOP' });
    expect(s.round!.music.status).toBe('stopped');
    expect(reducer(s, { type: 'RESUME' })).toBe(s);
    s = reducer(s, { type: 'REPLAY' });
    expect(s.round!.music).toEqual({ status: 'playing', cue: 2 });
  });

  it('will not play a song with no audio', () => {
    const s = reducer(started(), { type: 'NEXT_SONG', rand: 0 }); // manual order not set: random → song 02
    expect(s.round!.songId).not.toBe('01');
    expect(reducer(s, { type: 'PLAY' })).toBe(s);
  });

  it('next song keeps the round number and does not mark the skipped song played', () => {
    const s = reducer(started(), { type: 'NEXT_SONG', rand: 0 });
    expect(s.round!.number).toBe(1);
    expect(s.playedSongIds).toEqual([]);
  });

  it('manual mode: next song is the next unplayed in list order', () => {
    const base = { ...started(), selectionMode: 'manual' as const, playedSongIds: ['02'] };
    expect(reducer(base, { type: 'NEXT_SONG', rand: 0.9 }).round!.songId).toBe('03');
  });

  it('random song never picks the current or a played song', () => {
    const base = { ...started(), playedSongIds: Array.from({ length: 19 }, (_, i) => String(i + 2).padStart(2, '0')) };
    // unplayed: 01 (current) and 21
    for (const rand of [0, 0.5, 0.99]) expect(reducer(base, { type: 'RANDOM_SONG', rand }).round!.songId).toBe('21');
  });

  it('previous song goes back to the last revealed song', () => {
    let s = run(confirmed(), [{ type: 'NEXT_ROUND', rand: 0 }]);
    expect(s.round!.number).toBe(2);
    s = reducer(s, { type: 'PREVIOUS_SONG' });
    expect(s.round!.songId).toBe('01');
    expect(s.round!.stage).toBe('guessing');
    expect(s.playedSongIds).toEqual([]);
  });
});

describe('round flow', () => {
  it('confirm needs a selected player, then reveals and records the guesser', () => {
    expect(reducer(started(), { type: 'CONFIRM_ANSWER' }).round!.stage).toBe('guessing');
    const s = confirmed();
    expect(s.round).toMatchObject({ stage: 'revealed', singerId: 'bea' });
    expect(s.playedSongIds).toEqual(['01']);
    expect(s.players.find((p) => p.id === 'bea')!.guessed).toBe(1);
  });

  it('confirm pauses music that is playing', () => {
    const s = run(started(), [{ type: 'PLAY' }, { type: 'SELECT_PLAYER', playerId: 'joey' }, { type: 'CONFIRM_ANSWER' }]);
    expect(s.round!.music.status).toBe('paused');
  });

  it('nobody got it reveals the title and ends the round with no singer', () => {
    const s = reducer(started(), { type: 'NOBODY_GOT_IT' });
    expect(s.round!.stage).toBe('ended');
    expect(s.round!.singerId).toBeUndefined();
    expect(s.playedSongIds).toEqual(['01']);
  });

  it('start singing restarts the music from the clip start', () => {
    const s = singing();
    expect(s.round!.stage).toBe('singing');
    expect(s.round!.music.status).toBe('playing');
  });

  it('awards preset and custom points to the singer', () => {
    let s = reducer(singing(), { type: 'AWARD_POINTS' });
    expect(s.players.find((p) => p.id === 'bea')).toMatchObject({ score: 1, sung: 1 });
    expect(s.round).toMatchObject({ stage: 'ended', pointsAwarded: 1 });

    s = run(singing(), [{ type: 'SET_POINTS', points: 7.4 }, { type: 'AWARD_POINTS' }]);
    expect(s.players.find((p) => p.id === 'bea')!.score).toBe(7);
    expect(reducer(singing(), { type: 'SET_POINTS', points: -3 }).round!.pendingPoints).toBe(1);
  });

  it('restart round reverts points and stats and returns to stage 1 on the same song', () => {
    const s = run(singing(), [{ type: 'SET_POINTS', points: 5 }, { type: 'AWARD_POINTS' }, { type: 'RESTART_ROUND' }]);
    expect(s.players.find((p) => p.id === 'bea')).toMatchObject({ score: 0, guessed: 0, sung: 0 });
    expect(s.round).toMatchObject({ songId: '01', stage: 'guessing', number: 1, pointsAwarded: 0 });
    expect(s.playedSongIds).toEqual([]);
  });

  it('restart keeps manual score adjustments', () => {
    const s = run(singing(), [{ type: 'ADJUST_SCORE', playerId: 'bea', delta: 2 }, { type: 'AWARD_POINTS' }, { type: 'RESTART_ROUND' }]);
    expect(s.players.find((p) => p.id === 'bea')!.score).toBe(2);
  });

  it('next round moves on; after the last song the game finishes', () => {
    let s = reducer(reducer(singing(), { type: 'AWARD_POINTS' }), { type: 'NEXT_ROUND', rand: 0 });
    expect(s.round).toMatchObject({ number: 2, stage: 'guessing' });
    expect(s.round!.songId).not.toBe('01');

    const last = { ...confirmed(), playedSongIds: started().songs.map((x) => x.id) };
    s = reducer(last, { type: 'NEXT_ROUND', rand: 0 });
    expect(s.phase).toBe('finished');
  });

  it('end game finishes; new game clears players but keeps the library', () => {
    let s = reducer(singing(), { type: 'END_GAME' });
    expect(s.phase).toBe('finished');
    s = reducer(s, { type: 'NEW_GAME' });
    expect(s.phase).toBe('setup');
    expect(s.players).toEqual([]);
    expect(s.playedSongIds).toEqual([]);
    expect(s.songs[0].audio).toEqual(audio);
  });

  it('exit game returns to the dashboard, keeping players and songs but not scores', () => {
    const played = reducer(singing(), { type: 'AWARD_POINTS' });
    const s = reducer(played, { type: 'EXIT_GAME' });
    expect(s.phase).toBe('setup');
    expect(s.round).toBeUndefined();
    expect(s.players.map((p) => p.name)).toEqual(['Bea', 'Joey']);
    expect(s.players.every((p) => p.score === 0 && p.guessed === 0 && p.sung === 0)).toBe(true);
    expect(s.playedSongIds).toEqual([]);
    expect(s.songs[0].audio).toEqual(audio);
    expect(reducer(s, { type: 'EXIT_GAME' })).toBe(s);
  });

  it('scores never go below zero', () => {
    const s = reducer(started(), { type: 'ADJUST_SCORE', playerId: 'bea', delta: -1 });
    expect(s.players[0].score).toBe(0);
  });

  it('leaders lists co-leaders and is empty before anyone scores', () => {
    let s = started();
    expect(leaders(s)).toEqual([]);
    s = run(s, [{ type: 'ADJUST_SCORE', playerId: 'bea', delta: 3 }, { type: 'ADJUST_SCORE', playerId: 'joey', delta: 3 }]);
    expect(leaders(s).map((p) => p.id)).toEqual(['bea', 'joey']);
  });
});

describe('lyrics controls', () => {
  it('hide next line skips lines already hidden', () => {
    let s = run(singing(), [{ type: 'HIDE_NEXT_LINE' }, { type: 'HIDE_NEXT_LINE' }]);
    expect(s.round!.lyrics.hiddenLines).toEqual([1, 2]);
    s = run(s, [{ type: 'NEXT_LINE' }, { type: 'NEXT_LINE' }, { type: 'NEXT_LINE' }, { type: 'HIDE_NEXT_LINE' }]);
    expect(s.round!.lyrics).toMatchObject({ currentLine: 3, hiddenLines: [1, 2, 4] });
  });

  it('hide remaining hides every line after the current one', () => {
    const s = run(singing(), [{ type: 'NEXT_LINE' }, { type: 'HIDE_REMAINING' }]);
    expect(s.round!.lyrics.hiddenLines).toEqual([2, 3, 4]);
  });

  it('hide / show keeps hidden lines; reveal all clears them', () => {
    let s = run(singing(), [{ type: 'HIDE_NEXT_LINE' }, { type: 'HIDE_LYRICS' }]);
    expect(s.round!.lyrics.panelVisible).toBe(false);
    s = reducer(s, { type: 'SHOW_LYRICS' });
    expect(s.round!.lyrics).toMatchObject({ panelVisible: true, hiddenLines: [1] });
    s = run(s, [{ type: 'HIDE_LYRICS' }, { type: 'REVEAL_ALL' }]);
    expect(s.round!.lyrics).toMatchObject({ panelVisible: true, hiddenLines: [] });
  });

  it('current line stays within the lyrics', () => {
    let s = reducer(singing(), { type: 'PREV_LINE' });
    expect(s.round!.lyrics.currentLine).toBe(0);
    for (let i = 0; i < 10; i++) s = reducer(s, { type: 'NEXT_LINE' });
    expect(s.round!.lyrics.currentLine).toBe(4);
  });

  it('lyrics controls do nothing during stage 1', () => {
    const s = started();
    expect(reducer(s, { type: 'HIDE_NEXT_LINE' })).toBe(s);
  });
});

describe('reload', () => {
  it('restores a round mid-game with the music stopped', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    saveState(singing(), storage);
    const s = loadState(storage);
    expect(s.round).toMatchObject({ stage: 'singing', singerId: 'bea' });
    expect(s.round!.music.status).toBe('stopped');
  });
});
