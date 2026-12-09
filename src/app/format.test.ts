import { describe, expect, it } from 'vitest';
import { blankWords, lineAt, parseLyricsInput, shiftTimes, toLrc } from './format';
import { createInitialState, reducer } from './reducer';

describe('parseLyricsInput', () => {
  it('reads plain lyrics one line per row, skipping blanks', () => {
    expect(parseLyricsInput('first\n\n  second  \n')).toEqual({ lines: ['first', 'second'] });
  });

  it('reads timed LRC lyrics, skipping tags and instrumental markers', () => {
    const lrc = ['[ar:Someone]', '[ti:Song]', '[00:12.50]Line one', '[00:15.00]', '[00:17.25] Line two', '[01:02.5]Line three'].join('\n');
    expect(parseLyricsInput(lrc)).toEqual({ lines: ['Line one', 'Line two', 'Line three'], times: [12.5, 17.25, 62.5] });
  });

  it('handles repeated lines with several timestamps and sorts by time', () => {
    const lrc = '[00:30.00][00:10.00]Chorus\n[00:20.00]Verse';
    expect(parseLyricsInput(lrc)).toEqual({ lines: ['Chorus', 'Verse', 'Chorus'], times: [10, 20, 30] });
  });

  it('applies the LRC offset tag (positive = earlier)', () => {
    expect(parseLyricsInput('[offset:+500]\n[00:10.00]A\n[00:12.00]B').times).toEqual([9.5, 11.5]);
  });

  it('treats mostly-untimed text as plain lyrics', () => {
    expect(parseLyricsInput('one\ntwo\n[00:01.00]three').times).toBeUndefined();
  });

  it('round-trips through toLrc', () => {
    const parsed = parseLyricsInput(toLrc(['A', 'B'], [5.5, 65.25]));
    expect(parsed).toEqual({ lines: ['A', 'B'], times: [5.5, 65.25] });
  });
});

describe('lineAt', () => {
  it('finds the line the music has reached', () => {
    const times = [10, 20, 30];
    expect(lineAt(times, 0)).toBe(0);
    expect(lineAt(times, 19.9)).toBe(0);
    expect(lineAt(times, 20)).toBe(1);
    expect(lineAt(times, 99)).toBe(2);
  });
});

describe('timed lyrics in the game state', () => {
  it('stores timings with the lyrics and drops them if the counts differ', () => {
    let s = reducer(createInitialState(), { type: 'UPDATE_SONG', songId: '01', patch: { lyrics: ['a', 'b'], lyricTimes: [1, 2] } });
    expect(s.songs[0].lyricTimes).toEqual([1, 2]);
    s = reducer(s, { type: 'UPDATE_SONG', songId: '01', patch: { lyrics: ['a', 'b', 'c'] } });
    expect(s.songs[0].lyricTimes).toBeUndefined();
    s = reducer(s, { type: 'UPDATE_SONG', songId: '01', patch: { lyrics: ['a'], lyricTimes: [1] } });
    s = reducer(s, { type: 'UPDATE_SONG', songId: '01', patch: { lyricTimes: null } });
    expect(s.songs[0].lyricTimes).toBeUndefined();
  });

  it('SET_LINE moves the current line during singing only', () => {
    let s = createInitialState();
    s = reducer(s, { type: 'ADD_PLAYER', id: 'a', name: 'A' });
    s = reducer(s, { type: 'UPDATE_SONG', songId: '01', patch: { lyrics: ['x', 'y', 'z'], lyricTimes: [1, 2, 3] } });
    s = reducer(s, { type: 'START_GAME', rand: 0 });
    expect(reducer(s, { type: 'SET_LINE', line: 2 })).toBe(s);
    s = [{ type: 'SELECT_PLAYER', playerId: 'a' } as const, { type: 'CONFIRM_ANSWER' } as const, { type: 'START_SINGING' } as const].reduce(reducer, s);
    expect(reducer(s, { type: 'SET_LINE', line: 2 }).round!.lyrics.currentLine).toBe(2);
    expect(reducer(s, { type: 'SET_LINE', line: 9 }).round!.lyrics.currentLine).toBe(2);
  });
});


describe('blankWords', () => {
  it('draws one blank per word and keeps punctuation', () => {
    expect(blankWords("Made up, line (here)")).toEqual([
      { before: '', size: 4, after: '' },
      { before: '', size: 2, after: ',' },
      { before: '', size: 4, after: '' },
      { before: '(', size: 4, after: ')' },
    ]);
  });
  it("counts letters inside a word only (Don't → 4)", () => {
    expect(blankWords("Can't stop")[0]).toEqual({ before: '', size: 4, after: '' });
  });
  it('keeps a lone dash as text', () => {
    expect(blankWords('one - two')[1]).toEqual({ before: '-', size: 0, after: '' });
  });
});

describe('shiftTimes', () => {
  it('moves every time and never goes below 0', () => {
    expect(shiftTimes([0.05, 1.234, 10], -0.1)).toEqual([0, 1.13, 9.9]);
  });
});
