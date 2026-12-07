import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { normalizeState } from '../app/persist';
import type { GameState } from '../app/types';
import { createDefaultSongs } from '../data/songs';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** The Supabase client, or null when the app is built without cloud settings (fully offline). */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } })
    : null;

const TABLE = 'host_games';
const BUCKET = 'song-audio';

function client(): SupabaseClient {
  if (!supabase) throw new Error('Cloud backup is not set up.');
  return supabase;
}

export type CloudBackup = { state: GameState; updatedAt: string };

/** The part of the game worth backing up: playback status is left out (music always starts stopped). */
export function backupShape(state: GameState): GameState {
  return state.round ? { ...state, round: { ...state.round, music: { status: 'stopped', cue: 0 } } } : state;
}

/** True when this browser holds nothing worth keeping, so a cloud backup can replace it silently. */
export function isBlank(state: GameState): boolean {
  return (
    state.phase === 'setup' &&
    state.players.length === 0 &&
    state.songs.every((s) => !s.audio && s.lyrics.length === 0) &&
    // An edited song list is worth keeping too.
    JSON.stringify(state.songs.map((s) => [s.id, s.title])) === JSON.stringify(createDefaultSongs().map((s) => [s.id, s.title]))
  );
}

export async function pullBackup(): Promise<CloudBackup | null> {
  const { data, error } = await client().from(TABLE).select('state, updated_at').maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { state: normalizeState(data.state as Partial<GameState>), updatedAt: data.updated_at as string };
}

export async function pushBackup(userId: string, state: GameState): Promise<string> {
  const updatedAt = new Date().toISOString();
  const { error } = await client()
    .from(TABLE)
    .upsert({ user_id: userId, state: backupShape(state), updated_at: updatedAt });
  if (error) throw error;
  return updatedAt;
}

/** Audio files the game refers to: blobKey → mime type. */
export function audioFiles(state: GameState): Map<string, string> {
  const files = new Map<string, string>();
  for (const s of state.songs) {
    if (s.audio) files.set(s.audio.blobKey, s.audio.mime);
    if (s.vocal) files.set(s.vocal.blobKey, s.vocal.mime);
  }
  return files;
}

export async function listCloudAudio(userId: string): Promise<Set<string>> {
  const { data, error } = await client().storage.from(BUCKET).list(userId, { limit: 1000 });
  if (error) throw error;
  return new Set((data ?? []).map((o) => o.name));
}

export async function uploadAudio(userId: string, blobKey: string, blob: Blob, mime: string): Promise<void> {
  const { error } = await client()
    .storage.from(BUCKET)
    .upload(`${userId}/${blobKey}`, blob, { contentType: mime || blob.type || 'audio/mpeg', upsert: true });
  if (error) throw error;
}

export async function downloadAudio(userId: string, blobKey: string): Promise<Blob> {
  const { data, error } = await client().storage.from(BUCKET).download(`${userId}/${blobKey}`);
  if (error || !data) throw error ?? new Error('Download failed');
  return data;
}

export async function removeCloudAudio(userId: string, blobKeys: string[]): Promise<void> {
  if (blobKeys.length === 0) return;
  const { error } = await client()
    .storage.from(BUCKET)
    .remove(blobKeys.map((k) => `${userId}/${k}`));
  if (error) throw error;
}
