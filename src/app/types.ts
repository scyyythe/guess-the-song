export type SongAudio = { blobKey: string; fileName: string; mime: string; durationSec: number };

export type Song = {
  id: string; // "01".."20"
  title: string;
  /** The karaoke track (no singing): Stage 1 clips, and Stage 2 once the lyrics are hidden. */
  audio?: SongAudio;
  /** Optional vocal version (with singing): plays in Stage 2 while the lyrics are shown. */
  vocal?: SongAudio;
  /** Seconds the karaoke track runs ahead of the vocal version (karaoke time = vocal time + offset). */
  vocalOffsetSec?: number;
  clipStartSec: number;
  clipLengthSec: number;
  lyrics: string[]; // host-provided, one entry per line; [] if none
  /** Start time (seconds in the track) of each lyric line, from a timed (LRC) lyrics file. */
  lyricTimes?: number[];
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

export type MusicStatus = 'playing' | 'paused' | 'stopped';

export type Round = {
  number: number; // 1..20
  songId: string;
  stage: RoundStage;
  /** Stage 1 pick in the "Who guessed it?" panel (before confirming). */
  selectedPlayerId?: string;
  singerId?: string; // set on confirm
  /** Points chosen in the judge panel, awarded with AWARD_POINTS. */
  pendingPoints: number;
  pointsAwarded: number; // reverted on restart
  lyrics: { panelVisible: boolean; currentLine: number; hiddenLines: number[] };
  /** `cue` goes up whenever playback must restart from the clip start. */
  music: { status: MusicStatus; cue: number };
};

export type SelectionMode = 'random' | 'manual';

export type GameState = {
  phase: 'setup' | 'playing' | 'finished';
  selectionMode: SelectionMode;
  /** Manual mode: the unplayed song the host picked for the first round. */
  manualSongId?: string;
  players: Player[];
  songs: Song[];
  playedSongIds: string[];
  history: string[]; // revealed songs in order, for Previous Song
  round?: Round;
};
