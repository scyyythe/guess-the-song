import type { GameState, Round } from './types';
import { createInitialState } from './reducer';

const KEY = 'gtss.state.v1';

/** Brings a saved round up to the current shape. Audio never survives a reload, so music starts stopped. */
function normalizeRound(r: Partial<Round> | undefined): Round | undefined {
  if (!r || !r.songId) return undefined;
  return {
    number: r.number ?? 1,
    songId: r.songId,
    stage: r.stage ?? 'guessing',
    selectedPlayerId: r.selectedPlayerId,
    singerId: r.singerId,
    pendingPoints: r.pendingPoints ?? 1,
    pointsAwarded: r.pointsAwarded ?? 0,
    lyrics: {
      panelVisible: r.lyrics?.panelVisible ?? true,
      currentLine: r.lyrics?.currentLine ?? 0,
      hiddenLines: r.lyrics?.hiddenLines ?? [],
    },
    music: { status: 'stopped', cue: r.music?.cue ?? 0 },
  };
}

/** Loads saved state, falling back to a fresh game. Song titles always come from the bundled list. */
export function loadState(storage: Pick<Storage, 'getItem'> = localStorage): GameState {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return createInitialState();
    return normalizeState(JSON.parse(raw) as Partial<GameState>);
  } catch {
    return createInitialState();
  }
}

/** Turns saved data (from this browser or the cloud backup) into a valid game state. */
export function normalizeState(saved: Partial<GameState> | null | undefined): GameState {
  const fresh = createInitialState();
  if (!saved || typeof saved !== 'object') return fresh;
  try {
    // Titles stay fixed: keep the host's uploads, but take titles from the bundled list.
    const songs = fresh.songs.map((def) => {
      const s = saved.songs?.find((x) => x.id === def.id);
      return s ? { ...def, ...s, title: def.title } : def;
    });
    const state: GameState = { ...fresh, ...saved, songs, round: normalizeRound(saved.round) };
    if (state.phase !== 'setup' && !state.round) state.phase = 'setup';
    return state;
  } catch {
    return fresh;
  }
}

export function saveState(state: GameState, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: the game keeps running in memory.
  }
}
