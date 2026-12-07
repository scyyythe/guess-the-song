import type { Song } from './types';

/** Lowercase letters and digits only, accents removed: "Tearin' Up My Heart" → "tearinupmyheart". */
export function normTitle(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '');
}

function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return prev[b.length];
}

/** The file name without extension and bracketed notes like "(Karaoke Version)". */
export function cleanFileName(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[([{][^)\]}]*[)\]}]/g, ' ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The pieces of a name like "Artist - Title" or "TITLE - Artist" (either side can be the title). */
function nameParts(fileName: string): string[] {
  const clean = cleanFileName(fileName);
  const parts = clean.split(/\s+[-–—]\s+/).map((p) => p.trim()).filter(Boolean);
  return [clean, ...parts.filter((p) => p !== clean)];
}

/** How well a file name fits a song title, from 0 to 1. */
export function matchScore(fileName: string, title: string): number {
  const t = normTitle(title);
  if (!t) return 0;
  let best = 0;
  for (const part of nameParts(fileName)) {
    const p = normTitle(part);
    if (!p) continue;
    if (p === t) return 1;
    best = Math.max(best, 1 - editDistance(p, t) / Math.max(p.length, t.length));
  }
  // A longer title inside the whole name ("…totaleclipseoftheheart…").
  if (t.length >= 6 && normTitle(cleanFileName(fileName)).includes(t)) best = Math.max(best, 0.85);
  return best;
}

export const MATCH_THRESHOLD = 0.8;

/**
 * Pairs each file with the song it most likely is. Best scores are paired first and
 * a song gets at most one file; files with no good match get null.
 */
export function matchFiles(fileNames: string[], songs: Song[]): (string | null)[] {
  const pairs: { f: number; s: string; score: number }[] = [];
  fileNames.forEach((name, f) => {
    for (const song of songs) {
      const score = matchScore(name, song.title);
      if (score >= MATCH_THRESHOLD) pairs.push({ f, s: song.id, score });
    }
  });
  pairs.sort((a, b) => b.score - a.score || a.f - b.f);
  const result: (string | null)[] = fileNames.map(() => null);
  const taken = new Set<string>();
  for (const { f, s } of pairs) {
    if (result[f] !== null || taken.has(s)) continue;
    result[f] = s;
    taken.add(s);
  }
  return result;
}

/** A starting title for a file that matched no song: the part after "Artist - ", else the cleaned name. */
export function suggestTitle(fileName: string): string {
  const clean = cleanFileName(fileName);
  const parts = clean.split(/\s+[-–—]\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[parts.length - 1] : clean).trim();
}
