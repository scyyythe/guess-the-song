import type { ColorIndex, GameState, Player, Round, SelectionMode, Song, SongAudio } from './types';
import { createDefaultSongs, DEFAULT_CLIP_LENGTH_SEC } from '../data/songs';

export type SongPatch = {
  audio?: SongAudio | null; // null removes the audio
  vocal?: SongAudio | null; // null removes the vocal version
  vocalOffsetSec?: number;
  clipStartSec?: number;
  clipLengthSec?: number;
  lyrics?: string[];
  lyricTimes?: number[] | null; // null removes the timing
};

/** `rand` is a number in [0, 1), passed in so the reducer stays pure. */
export type Action =
  | { type: 'LOAD_STATE'; state: GameState }
  // setup
  | { type: 'ADD_PLAYER'; id: string; name: string }
  | { type: 'REMOVE_PLAYER'; id: string }
  | { type: 'SET_SELECTION_MODE'; mode: SelectionMode }
  | { type: 'SELECT_MANUAL_SONG'; songId: string }
  | { type: 'RESET_COLLECTION' }
  | { type: 'START_GAME'; rand: number }
  // song library
  | { type: 'UPDATE_SONG'; songId: string; patch: SongPatch }
  // music
  | { type: 'PLAY' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'STOP' }
  | { type: 'REPLAY' }
  | { type: 'CLIP_ENDED' }
  | { type: 'NEXT_SONG'; rand: number }
  | { type: 'PREVIOUS_SONG' }
  | { type: 'RANDOM_SONG'; rand: number }
  | { type: 'PICK_SONG'; songId: string }
  // game
  | { type: 'SELECT_PLAYER'; playerId: string }
  | { type: 'CONFIRM_ANSWER' }
  | { type: 'NOBODY_GOT_IT' }
  | { type: 'START_SINGING' }
  | { type: 'SET_POINTS'; points: number }
  | { type: 'AWARD_POINTS' }
  | { type: 'NEXT_ROUND'; rand: number }
  | { type: 'RESTART_ROUND' }
  | { type: 'END_GAME' }
  | { type: 'ADJUST_SCORE'; playerId: string; delta: number }
  | { type: 'NEW_GAME' }
  /** Leave the game for the dashboard: keeps players and songs, clears scores and progress. */
  | { type: 'EXIT_GAME' }
  // lyrics
  | { type: 'SHOW_LYRICS' }
  | { type: 'HIDE_LYRICS' }
  | { type: 'REVEAL_ALL' }
  | { type: 'HIDE_NEXT_LINE' }
  | { type: 'HIDE_REMAINING' }
  | { type: 'NEXT_LINE' }
  | { type: 'PREV_LINE' }
  /** Timed lyrics: the line the music has reached. */
  | { type: 'SET_LINE'; line: number }
  // ----- song list -----
  | { type: 'ADD_SONG'; id: string; title: string }
  | { type: 'RENAME_SONG'; songId: string; title: string }
  | { type: 'DELETE_SONG'; songId: string };

export const MAX_NAME_LENGTH = 24;
export const MAX_POINTS = 100;
export const MAX_SONG_TITLE_LENGTH = 80;
export const MAX_SONGS = 100;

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

export function currentSong(state: GameState): Song | undefined {
  return state.round && state.songs.find((s) => s.id === state.round!.songId);
}

export function singer(state: GameState): Player | undefined {
  return state.round?.singerId ? state.players.find((p) => p.id === state.round!.singerId) : undefined;
}

/** True once the room may see the current song's title. */
export function titleRevealed(state: GameState): boolean {
  return Boolean(state.round && state.round.stage !== 'guessing');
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

/** Returns an error message for an invalid song title, or null if it can be used. */
export function validateSongTitle(state: GameState, raw: string, exceptId?: string): string | null {
  const title = raw.trim();
  if (!title) return 'Type a song title first.';
  if (title.length > MAX_SONG_TITLE_LENGTH) return `Keep titles to ${MAX_SONG_TITLE_LENGTH} characters.`;
  const lower = title.toLowerCase();
  if (state.songs.some((s) => s.id !== exceptId && s.title.toLowerCase() === lower)) return `"${title}" is already in the list.`;
  return null;
}

/** The song's position in the list as the room sees it: "01", "02", … */
export function songNumber(state: GameState, songId: string | undefined): string {
  const i = state.songs.findIndex((s) => s.id === songId);
  return i < 0 ? '—' : String(i + 1).padStart(2, '0');
}

/** The song of the game in progress can't be deleted. */
export function canDeleteSong(state: GameState, songId: string): boolean {
  return !(state.phase !== 'setup' && state.round?.songId === songId);
}

export function canStartGame(state: GameState): boolean {
  return state.phase === 'setup' && state.players.length >= 1 && unplayedSongs(state).length > 0;
}

/** The song START GAME will use in manual mode. */
export function manualPick(state: GameState): Song | undefined {
  const pool = unplayedSongs(state);
  return pool.find((s) => s.id === state.manualSongId) ?? pool[0];
}

/** Players sorted by score (stable: registration order breaks ties). */
export function rankings(state: GameState): Player[] {
  return [...state.players].sort((a, b) => b.score - a.score);
}

/** Every player on the top score, or [] while nobody has scored. */
export function leaders(state: GameState): Player[] {
  const top = Math.max(0, ...state.players.map((p) => p.score));
  return top > 0 ? state.players.filter((p) => p.score === top) : [];
}

/** Unplayed songs other than the one on stage now. */
function candidates(state: GameState): Song[] {
  return unplayedSongs(state).filter((s) => s.id !== state.round?.songId);
}

function pickRandom(pool: Song[], rand: number): Song | undefined {
  if (pool.length === 0) return undefined;
  return pool[Math.min(pool.length - 1, Math.floor(rand * pool.length))];
}

/** Manual mode: the next candidate after the current song in list order (wrapping). */
function pickNextInOrder(state: GameState): Song | undefined {
  const pool = candidates(state);
  const at = state.songs.findIndex((s) => s.id === state.round?.songId);
  return pool.find((s) => state.songs.indexOf(s) > at) ?? pool[0];
}

function pickNext(state: GameState, rand: number): Song | undefined {
  return state.selectionMode === 'manual' ? pickNextInOrder(state) : pickRandom(candidates(state), rand);
}

// ---------- helpers ----------

function newRound(number: number, songId: string): Round {
  return {
    number,
    songId,
    stage: 'guessing',
    pendingPoints: 1,
    pointsAwarded: 0,
    lyrics: { panelVisible: true, currentLine: 0, hiddenLines: [] },
    music: { status: 'stopped', cue: 0 },
  };
}

/** Puts `songId` on stage as a fresh Stage 1 round. */
function goToSong(state: GameState, songId: string): GameState {
  return { ...state, phase: 'playing', round: newRound(state.playedSongIds.length + 1, songId) };
}

function withRound(state: GameState, patch: Partial<Round>): GameState {
  return state.round ? { ...state, round: { ...state.round, ...patch } } : state;
}

function withMusic(state: GameState, music: Partial<Round['music']>): GameState {
  return state.round ? withRound(state, { music: { ...state.round.music, ...music } }) : state;
}

function withLyrics(state: GameState, lyrics: Partial<Round['lyrics']>): GameState {
  return state.round ? withRound(state, { lyrics: { ...state.round.lyrics, ...lyrics } }) : state;
}

function updatePlayer(state: GameState, id: string | undefined, fn: (p: Player) => Player): Player[] {
  return state.players.map((p) => (p.id === id ? fn(p) : p));
}

/** Marks the current song as played (title is now known to the room). */
function markPlayed(state: GameState): GameState {
  const id = state.round!.songId;
  if (state.playedSongIds.includes(id)) return state;
  return { ...state, playedSongIds: [...state.playedSongIds, id], history: [...state.history, id] };
}

function unmarkPlayed(state: GameState, id: string): GameState {
  return {
    ...state,
    playedSongIds: state.playedSongIds.filter((x) => x !== id),
    history: state.history.filter((x) => x !== id),
  };
}

const inPlay = (s: GameState) => s.phase === 'playing' && s.round !== undefined;
const lyricsStage = (s: GameState) => inPlay(s) && (s.round!.stage === 'revealed' || s.round!.stage === 'singing');

// ---------- reducer ----------

export function reducer(state: GameState, action: Action): GameState {
  const round = state.round;

  switch (action.type) {
    // Replaces the whole game, e.g. when restoring the cloud backup. The state is already normalized.
    case 'LOAD_STATE':
      return action.state;

    // ----- setup -----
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

    // ----- song list -----
    case 'ADD_SONG': {
      if (state.songs.length >= MAX_SONGS || state.songs.some((s) => s.id === action.id)) return state;
      if (validateSongTitle(state, action.title)) return state;
      return {
        ...state,
        songs: [
          ...state.songs,
          { id: action.id, title: action.title.trim(), clipStartSec: 0, clipLengthSec: DEFAULT_CLIP_LENGTH_SEC, lyrics: [] },
        ],
      };
    }

    case 'RENAME_SONG': {
      if (!state.songs.some((s) => s.id === action.songId)) return state;
      if (validateSongTitle(state, action.title, action.songId)) return state;
      return {
        ...state,
        songs: state.songs.map((s) => (s.id === action.songId ? { ...s, title: action.title.trim() } : s)),
      };
    }

    case 'DELETE_SONG': {
      if (!state.songs.some((s) => s.id === action.songId) || !canDeleteSong(state, action.songId)) return state;
      const keep = (id: string) => id !== action.songId;
      return {
        ...state,
        songs: state.songs.filter((s) => keep(s.id)),
        playedSongIds: state.playedSongIds.filter(keep),
        history: state.history.filter(keep),
        manualSongId: state.manualSongId === action.songId ? undefined : state.manualSongId,
      };
    }

    case 'RESET_COLLECTION': {
      // The song on stage stays played if the room has already seen its title.
      const keep = round && titleRevealed(state) && state.phase === 'playing' ? [round.songId] : [];
      return { ...state, playedSongIds: keep, history: keep, manualSongId: undefined };
    }

    case 'START_GAME': {
      if (!canStartGame(state)) return state;
      const song =
        state.selectionMode === 'manual' ? manualPick(state) : pickRandom(unplayedSongs(state), action.rand);
      if (!song) return state;
      return { ...goToSong(state, song.id), manualSongId: undefined };
    }

    case 'EXIT_GAME':
      if (state.phase === 'setup') return state;
      return {
        ...state,
        phase: 'setup',
        round: undefined,
        playedSongIds: [],
        history: [],
        manualSongId: undefined,
        players: state.players.map((p) => ({ ...p, score: 0, guessed: 0, sung: 0 })),
      };

    case 'NEW_GAME':
      return { ...createInitialState(), songs: state.songs, selectionMode: state.selectionMode };

    // ----- song library -----
    case 'UPDATE_SONG': {
      const { audio, vocal, lyricTimes, ...rest } = action.patch;
      return {
        ...state,
        songs: state.songs.map((s) => {
          if (s.id !== action.songId) return s;
          const next: Song = { ...s, ...rest };
          if (audio === null) delete next.audio;
          else if (audio) next.audio = audio;
          if (vocal === null) delete next.vocal;
          else if (vocal) next.vocal = vocal;
          if (!next.vocalOffsetSec) delete next.vocalOffsetSec;
          if (lyricTimes === null) delete next.lyricTimes;
          else if (lyricTimes) next.lyricTimes = lyricTimes;
          // Timings only make sense if there is one per line.
          if (next.lyricTimes && next.lyricTimes.length !== next.lyrics.length) delete next.lyricTimes;
          next.clipStartSec = Math.max(0, next.clipStartSec);
          next.clipLengthSec = Math.max(5, next.clipLengthSec);
          return next;
        }),
      };
    }

    // ----- music -----
    case 'PLAY':
    case 'REPLAY':
      if (!inPlay(state) || round!.stage === 'ended' || !currentSong(state)?.audio) return state;
      return withMusic(state, { status: 'playing', cue: round!.music.cue + 1 });

    case 'PAUSE':
      if (!inPlay(state) || round!.music.status !== 'playing') return state;
      return withMusic(state, { status: 'paused' });

    case 'RESUME':
      if (!inPlay(state) || round!.music.status !== 'paused') return state;
      return withMusic(state, { status: 'playing' });

    case 'STOP':
    case 'CLIP_ENDED':
      if (!inPlay(state)) return state;
      return withMusic(state, { status: 'stopped' });

    case 'NEXT_SONG':
    case 'RANDOM_SONG': {
      if (!inPlay(state)) return state;
      const song =
        action.type === 'RANDOM_SONG' ? pickRandom(candidates(state), action.rand) : pickNext(state, action.rand);
      return song ? goToSong(state, song.id) : state;
    }

    case 'PICK_SONG': {
      if (!inPlay(state) || !candidates(state).some((s) => s.id === action.songId)) return state;
      return goToSong(state, action.songId);
    }

    case 'PREVIOUS_SONG': {
      if (!inPlay(state)) return state;
      const prev = [...state.history].reverse().find((id) => id !== round!.songId);
      if (!prev) return state;
      // Replays that song from Stage 1. Points already won on it are kept.
      return goToSong(unmarkPlayed(state, prev), prev);
    }

    // ----- game -----
    case 'SELECT_PLAYER':
      if (!inPlay(state) || round!.stage !== 'guessing') return state;
      if (!state.players.some((p) => p.id === action.playerId)) return state;
      return withRound(state, { selectedPlayerId: action.playerId });

    case 'CONFIRM_ANSWER': {
      if (!inPlay(state) || round!.stage !== 'guessing' || !round!.selectedPlayerId) return state;
      const id = round!.selectedPlayerId;
      if (!state.players.some((p) => p.id === id)) return state;
      const s = markPlayed(state);
      return {
        ...s,
        players: updatePlayer(s, id, (p) => ({ ...p, guessed: p.guessed + 1 })),
        round: {
          ...round!,
          stage: 'revealed',
          singerId: id,
          music: { ...round!.music, status: round!.music.status === 'playing' ? 'paused' : round!.music.status },
        },
      };
    }

    case 'NOBODY_GOT_IT': {
      if (!inPlay(state) || round!.stage !== 'guessing') return state;
      const s = markPlayed(state);
      return { ...s, round: { ...round!, stage: 'ended', selectedPlayerId: undefined, music: { ...round!.music, status: 'stopped' } } };
    }

    case 'START_SINGING': {
      if (!inPlay(state) || round!.stage !== 'revealed') return state;
      const hasAudio = Boolean(currentSong(state)?.audio);
      return withRound(state, {
        stage: 'singing',
        music: hasAudio ? { status: 'playing', cue: round!.music.cue + 1 } : round!.music,
      });
    }

    case 'SET_POINTS': {
      if (!inPlay(state) || !Number.isFinite(action.points)) return state;
      const points = Math.min(MAX_POINTS, Math.max(1, Math.round(action.points)));
      return withRound(state, { pendingPoints: points });
    }

    case 'AWARD_POINTS': {
      if (!inPlay(state) || round!.stage !== 'singing' || !round!.singerId) return state;
      const pts = round!.pendingPoints;
      return {
        ...state,
        players: updatePlayer(state, round!.singerId, (p) => ({ ...p, score: p.score + pts, sung: p.sung + 1 })),
        round: { ...round!, stage: 'ended', pointsAwarded: pts, music: { ...round!.music, status: 'stopped' } },
      };
    }

    case 'NEXT_ROUND': {
      if (!inPlay(state)) return state;
      const song = pickNext(state, action.rand);
      if (!song) return { ...state, phase: 'finished', round: { ...round!, music: { ...round!.music, status: 'stopped' } } };
      return goToSong(state, song.id);
    }

    case 'RESTART_ROUND': {
      if (!inPlay(state)) return state;
      const r = round!;
      let s = state;
      if (r.singerId) {
        s = {
          ...s,
          players: updatePlayer(s, r.singerId, (p) => ({
            ...p,
            score: Math.max(0, p.score - r.pointsAwarded),
            guessed: Math.max(0, p.guessed - 1),
            sung: Math.max(0, p.sung - (r.pointsAwarded > 0 ? 1 : 0)),
          })),
        };
      }
      if (r.stage !== 'guessing') s = unmarkPlayed(s, r.songId);
      return { ...s, round: newRound(r.number, r.songId) };
    }

    case 'END_GAME':
      if (state.phase !== 'playing') return state;
      return { ...withMusic(state, { status: 'stopped' }), phase: 'finished' };

    case 'ADJUST_SCORE':
      if (state.phase === 'setup') return state;
      return {
        ...state,
        players: updatePlayer(state, action.playerId, (p) => ({ ...p, score: Math.max(0, p.score + action.delta) })),
      };

    // ----- lyrics -----
    case 'SHOW_LYRICS':
      if (!lyricsStage(state)) return state;
      return withLyrics(state, { panelVisible: true });

    case 'HIDE_LYRICS':
      if (!lyricsStage(state)) return state;
      return withLyrics(state, { panelVisible: false });

    case 'REVEAL_ALL':
      if (!lyricsStage(state)) return state;
      return withLyrics(state, { panelVisible: true, hiddenLines: [] });

    case 'HIDE_NEXT_LINE': {
      if (!lyricsStage(state)) return state;
      const { currentLine, hiddenLines } = round!.lyrics;
      const total = currentSong(state)?.lyrics.length ?? 0;
      for (let i = currentLine + 1; i < total; i++) {
        if (!hiddenLines.includes(i)) return withLyrics(state, { hiddenLines: [...hiddenLines, i].sort((a, b) => a - b) });
      }
      return state;
    }

    case 'HIDE_REMAINING': {
      if (!lyricsStage(state)) return state;
      const { currentLine, hiddenLines } = round!.lyrics;
      const total = currentSong(state)?.lyrics.length ?? 0;
      const after = Array.from({ length: Math.max(0, total - currentLine - 1) }, (_, k) => currentLine + 1 + k);
      return withLyrics(state, { hiddenLines: [...new Set([...hiddenLines, ...after])].sort((a, b) => a - b) });
    }

    case 'NEXT_LINE': {
      if (!lyricsStage(state)) return state;
      const total = currentSong(state)?.lyrics.length ?? 0;
      return withLyrics(state, { currentLine: Math.min(Math.max(0, total - 1), round!.lyrics.currentLine + 1) });
    }

    case 'SET_LINE': {
      if (!lyricsStage(state)) return state;
      const total = currentSong(state)?.lyrics.length ?? 0;
      const line = Math.min(Math.max(0, total - 1), Math.max(0, Math.floor(action.line)));
      return line === round!.lyrics.currentLine ? state : withLyrics(state, { currentLine: line });
    }

    case 'PREV_LINE':
      if (!lyricsStage(state)) return state;
      return withLyrics(state, { currentLine: Math.max(0, round!.lyrics.currentLine - 1) });

    default:
      return state;
  }
}
