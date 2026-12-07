import type { Song } from '../app/types';

/**
 * The default collection: song TITLES ONLY.
 * Lyrics and audio are never bundled. They come from the host's uploads.
 */
export const DEFAULT_TITLES: readonly string[] = [
  'I Want It That Way',
  "Tearin' Up My Heart",
  'Boulevard of Broken Dreams',
  'Wonderwall',
  'Harana',
  '214',
  "I'm With You",
  'California Gurls',
  'Chiksilog',
  'Until I Found You',
  'Pasilyo',
  'Ikaw Lang',
  'Blinding Lights',
  'Somebody That I Used to Know',
  'Sweet Caroline',
  'Sugar',
  'Torn',
  'Kung Siya Man',
  'Total Eclipse of the Heart',
  'No One',
];

export const DEFAULT_CLIP_LENGTH_SEC = 30;

export function createDefaultSongs(): Song[] {
  return DEFAULT_TITLES.map((title, i) => ({
    id: String(i + 1).padStart(2, '0'),
    title,
    clipStartSec: 0,
    clipLengthSec: DEFAULT_CLIP_LENGTH_SEC,
    lyrics: [],
  }));
}
