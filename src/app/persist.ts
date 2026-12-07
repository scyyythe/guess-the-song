import type { GameState, Round, Song } from './types';
import { DEFAULT_CLIP_LENGTH_SEC, DEFAULT_TITLES, defaultSongId, LEGACY_DEFAULT_TITLES } from '../data/songs';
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

/** Loads saved state, falling back to a fresh game. */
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
    const songs = upgradeLegacyList(normalizeSongs(saved.songs, fresh.songs));
    const ids = new Set(songs.map((s) => s.id));
    const known = (list: unknown) => (Array.isArray(list) ? list.filter((id): id is string => ids.has(id)) : []);
    let round = normalizeRound(saved.round);
    if (round && !ids.has(round.songId)) round = undefined;
    const state: GameState = {
      ...fresh,
      ...saved,
      songs,
      playedSongIds: known(saved.playedSongIds),
      history: known(saved.history),
      manualSongId: saved.manualSongId && ids.has(saved.manualSongId) ? saved.manualSongId : undefined,
      round,
    };
    if (state.phase !== 'setup' && !state.round) state.phase = 'setup';
    return state;
  } catch {
    return fresh;
  }
}

/**
 * A list the host never edited (still the first 20-song default) moves to the current default list:
 * titles change only on songs with no audio or lyrics yet (uploads always stay with their song),
 * and songs new to the default list are added at the end.
 */
export function upgradeLegacyList(songs: Song[]): Song[] {
  const untouched =
    songs.length === LEGACY_DEFAULT_TITLES.length &&
    songs.every((s, i) => s.id === defaultSongId(i) && s.title === LEGACY_DEFAULT_TITLES[i]);
  if (!untouched) return songs;
  const upgraded = songs.map((s, i) => {
    const next = DEFAULT_TITLES[i];
    const empty = !s.audio && s.lyrics.length === 0;
    return next && (empty || next.toLowerCase() === s.title.toLowerCase()) ? { ...s, title: next } : s;
  });
  const titles = new Set(upgraded.map((s) => s.title.toLowerCase()));
  DEFAULT_TITLES.slice(songs.length).forEach((title, k) => {
    if (titles.has(title.toLowerCase())) return;
    upgraded.push({ id: defaultSongId(songs.length + k), title, clipStartSec: 0, clipLengthSec: DEFAULT_CLIP_LENGTH_SEC, lyrics: [] });
  });
  return upgraded;
}

/** The host's own song list (titles they added, renamed or deleted), with defaults filled in. */
function normalizeSongs(saved: unknown, defaults: Song[]): Song[] {
  if (!Array.isArray(saved)) return defaults;
  const seen = new Set<string>();
  const songs: Song[] = [];
  for (const raw of saved as Partial<Song>[]) {
    if (!raw || typeof raw.id !== 'string' || seen.has(raw.id)) continue;
    const def = defaults.find((d) => d.id === raw.id);
    const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : def?.title;
    if (!title) continue;
    seen.add(raw.id);
    songs.push({
      id: raw.id,
      title,
      audio: raw.audio,
      ...(raw.vocal ? { vocal: raw.vocal } : {}),
      ...(typeof raw.vocalOffsetSec === 'number' && raw.vocalOffsetSec ? { vocalOffsetSec: raw.vocalOffsetSec } : {}),
      clipStartSec: typeof raw.clipStartSec === 'number' ? raw.clipStartSec : 0,
      clipLengthSec: typeof raw.clipLengthSec === 'number' ? raw.clipLengthSec : DEFAULT_CLIP_LENGTH_SEC,
      lyrics: Array.isArray(raw.lyrics) ? raw.lyrics.filter((l): l is string => typeof l === 'string') : [],
      ...(Array.isArray(raw.lyricTimes) && raw.lyricTimes.length === raw.lyrics?.length ? { lyricTimes: raw.lyricTimes } : {}),
    });
  }
  return songs;
}

export function saveState(state: GameState, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: the game keeps running in memory.
  }
}
