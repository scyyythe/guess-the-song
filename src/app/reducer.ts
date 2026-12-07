import type { ColorIndex, GameState, Round, SelectionMode, Song } from './types';
import { createDefaultSongs } from '../data/songs';

export type Action =
  | { type: 'ADD_PLAYER'; id: string; name: string }
  | { type: 'REMOVE_PLAYER'; id: string }
  | { type: 'SET_SELECTION_MODE'; mode: SelectionMode }
  | { type: 'SELECT_MANUAL_SONG'; songId: string }
  | { type: 'RESET_COLLECTION' }
  /** `rand` is a number in [0, 1), passed in so the reducer stays pure. */
  | { type: 'START_GAME'; rand: number }
  /** TEMPORARY: leaves the placeholder Stage 1 screen until the real one exists. */
  | { type: 'BACK_TO_SETUP' };

export const MAX_NAME_LENGTH = 24;

export function createInitialState(): GameState {
  return {
    phase: 'setup',
    selectionMode: 'random',
    players: [],
    songs: createDefaultSongs(),
    playedSongIds: [],
    history: [],
  };
}

// ---------- selectors ----------

export function unplayedSongs(state: GameState): Song[] {
  return state.songs.filter((s) => !state.playedSongIds.includes(s.id));
}

/** Returns an error message for an invalid name, or null if it can be added. */
export function validatePlayerName(state: GameState, raw: string): string | null {
  const name = raw.trim();
  if (!name) return 'Type a name first.';
  if (name.length > MAX_NAME_LENGTH) return `Keep names to ${MAX_NAME_LENGTH} characters.`;
  const lower = name.toLowerCase();
  if (state.players.some((p) => p.name.toLowerCase() === lower)) return `${name} is already playing.`;
  return null;
}

export function canStartGame(state: GameState): boolean {
  return state.phase === 'setup' && state.players.length >= 1 && unplayedSongs(state).length > 0;
}

/** The song START GAME will use (manual mode only; random is decided at start). */
export function manualPick(state: GameState): Song | undefined {
  const pool = unplayedSongs(state);
  return pool.find((s) => s.id === state.manualSongId) ?? pool[0];
}

export function pickSong(state: GameState, rand: number): Song | undefined {
  const pool = unplayedSongs(state);
  if (pool.length === 0) return undefined;
  if (state.selectionMode === 'manual') return manualPick(state);
  const i = Math.min(pool.length - 1, Math.floor(rand * pool.length));
  return pool[i];
}

function newRound(number: number, songId: string): Round {
  return {
    number,
    songId,
    stage: 'guessing',
    pointsAwarded: 0,
    lyrics: { panelVisible: true, currentLine: 0, hiddenLines: [] },
    music: { status: 'stopped', positionSec: 0 },
  };
}

// ---------- reducer ----------

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'ADD_PLAYER': {
      if (state.phase !== 'setup' || validatePlayerName(state, action.name)) return state;
      const last = state.players[state.players.length - 1];
      const colorIndex = (last ? (last.colorIndex + 1) % 3 : 0) as ColorIndex;
      return {
        ...state,
        players: [
          ...state.players,
          { id: action.id, name: action.name.trim(), colorIndex, score: 0, guessed: 0, sung: 0 },
        ],
      };
    }

    case 'REMOVE_PLAYER':
      if (state.phase !== 'setup') return state;
      return { ...state, players: state.players.filter((p) => p.id !== action.id) };

    case 'SET_SELECTION_MODE':
      return { ...state, selectionMode: action.mode };

    case 'SELECT_MANUAL_SONG':
      if (!unplayedSongs(state).some((s) => s.id === action.songId)) return state;
      return { ...state, manualSongId: action.songId };

    case 'RESET_COLLECTION':
      return { ...state, playedSongIds: [], history: [], manualSongId: undefined };

    case 'START_GAME': {
      if (!canStartGame(state)) return state;
      const song = pickSong(state, action.rand);
      if (!song) return state;
      return {
        ...state,
        phase: 'playing',
        manualSongId: undefined,
        round: newRound(state.playedSongIds.length + 1, song.id),
      };
    }

    case 'BACK_TO_SETUP':
      return { ...state, phase: 'setup', round: undefined };

    default:
      return state;
  }
}
