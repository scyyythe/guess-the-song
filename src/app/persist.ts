import type { GameState } from './types';
import { createInitialState } from './reducer';

const KEY = 'gtss.state.v1';

/** Loads saved state, falling back to a fresh game. Song titles always come from the bundled list. */
export function loadState(storage: Pick<Storage, 'getItem'> = localStorage): GameState {
  const fresh = createInitialState();
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return fresh;
    const saved = JSON.parse(raw) as Partial<GameState>;
    // Titles stay fixed: keep the host's uploads, but take titles from the bundled list.
    const songs = fresh.songs.map((def) => {
      const s = saved.songs?.find((x) => x.id === def.id);
      return s ? { ...def, ...s, title: def.title } : def;
    });
    return { ...fresh, ...saved, songs };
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
