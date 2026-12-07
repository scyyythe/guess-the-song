export type Song = {
  id: string; // "01".."20"
  title: string;
  audio?: { blobKey: string; fileName: string; mime: string; durationSec: number };
  clipStartSec: number;
  clipLengthSec: number;
  lyrics: string[]; // host-provided, one entry per line; [] if none
};

export type ColorIndex = 0 | 1 | 2;

export type Player = {
  id: string;
  name: string;
  colorIndex: ColorIndex;
  score: number;
  guessed: number;
  sung: number;
};

export type RoundStage = 'guessing' | 'revealed' | 'singing' | 'ended';

export type Round = {
  number: number; // 1..20
  songId: string;
  stage: RoundStage;
  singerId?: string;
  pointsAwarded: number;
  lyrics: { panelVisible: boolean; currentLine: number; hiddenLines: number[] };
  music: { status: 'playing' | 'paused' | 'stopped'; positionSec: number };
};

export type SelectionMode = 'random' | 'manual';

export type GameState = {
  phase: 'setup' | 'playing' | 'finished';
  selectionMode: SelectionMode;
  /** Manual mode: the unplayed song the host has picked for the next round. */
  manualSongId?: string;
  players: Player[];
  songs: Song[];
  playedSongIds: string[];
  history: string[]; // for Previous Song
  round?: Round;
};
