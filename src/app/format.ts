export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Parses "1:05", "65" or "1:05.5" into seconds; null if not a time. */
export function parseTime(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const m = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(t);
  if (!m) return null;
  return (m[1] ? Number(m[1]) * 60 : 0) + Number(m[2]);
}

/** One lyric line per row; blank rows are ignored. */
export function parseLyrics(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

export type ParsedLyrics = { lines: string[]; times?: number[] };

const LEADING_TAGS = /^((?:\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\])+)(.*)$/;
const ONE_TAG = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

/**
 * Reads lyrics the host pasted or attached. Timed lyrics (LRC: "[01:23.45] line")
 * give each line a start time in the track; anything else is plain, one line per row.
 * Blank rows, LRC tags like [ar:...] and lines with no words are skipped.
 */
export function parseLyricsInput(text: string): ParsedLyrics {
  let offsetSec = 0;
  const timed: { t: number; text: string }[] = [];
  const plain: string[] = [];
  let timedRows = 0;

  for (const raw of text.split(/\r?\n/)) {
    const row = raw.trim();
    if (!row) continue;
    const offset = /^\[offset:\s*([+-]?\d+)\s*\]$/i.exec(row);
    if (offset) {
      offsetSec = Number(offset[1]) / 1000;
      continue;
    }
    if (/^\[[a-z#]+:[^\]]*\]$/i.test(row)) continue; // [ar:..], [ti:..], [length:..]
    const m = LEADING_TAGS.exec(row);
    if (!m) {
      plain.push(row);
      continue;
    }
    timedRows++;
    const words = m[2].trim();
    if (!words) continue; // instrumental marker
    for (const tag of m[1].matchAll(ONE_TAG)) {
      const frac = tag[3] ? Number(tag[3]) / 10 ** tag[3].length : 0;
      timed.push({ t: Number(tag[1]) * 60 + Number(tag[2]) + frac, text: words });
    }
  }

  if (timedRows > 0 && timedRows >= plain.length && timed.length > 0) {
    timed.sort((a, b) => a.t - b.t);
    // A positive LRC offset shows lyrics earlier.
    return { lines: timed.map((x) => x.text), times: timed.map((x) => Math.max(0, x.t - offsetSec)) };
  }
  return { lines: parseLyrics(text) };
}

/** Writes lines + start times back out as LRC, for editing in the library. */
export function toLrc(lines: string[], times: number[]): string {
  return lines
    .map((line, i) => {
      const t = Math.max(0, times[i] ?? 0);
      const mm = String(Math.floor(t / 60)).padStart(2, '0');
      const ss = (t % 60).toFixed(2).padStart(5, '0');
      return `[${mm}:${ss}]${line}`;
    })
    .join('\n');
}

/** Index of the line being sung at `sec` (track time), or 0 before the first line. */
export function lineAt(times: number[], sec: number): number {
  let i = 0;
  while (i + 1 < times.length && times[i + 1] <= sec) i++;
  return i;
}

export type BlankWord = { before: string; size: number; after: string };

/**
 * A hidden line drawn as blanks, one per word, with its punctuation kept:
 * "Don't hide, me" → blanks of 5, 4 (then ","), 2 letters. Words are never shown.
 */
export function blankWords(line: string): BlankWord[] {
  return line
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const m = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(word)!;
      const size = [...m[2]].filter((c) => /[\p{L}\p{N}]/u.test(c)).length;
      return size ? { before: m[1], size, after: m[3] } : { before: word, size: 0, after: '' };
    });
}

/** Moves every line time by `delta` seconds (never below 0), rounded to hundredths. */
export function shiftTimes(times: number[], delta: number): number[] {
  return times.map((t) => Math.max(0, Math.round((t + delta) * 100) / 100));
}
