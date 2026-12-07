# CLAUDE.md — Guess the Song and Sing It

Project specification for a single-host party game web app. Read this whole file before writing code.

---

## 0. Status and ground rules

- **Current phase: design review.** The visual design is the canvas "Guess the Song and Sing It — Design Review" (https://claude.ai/artifact/5oDT7QTegiDNgkKPe4bqv6). **Do not start coding until the host (Angel) approves the design.** Once it's approved, build exactly what this file describes.
- **Scope is one game only:** *Guess the Song and Sing It*, played as two consecutive stages each round. Don't build other games, mini-games, modules, accounts, lobbies or anything that isn't required by this file.
- **Lyrics and copyright:** never bundle, hard-code, scrape or generate song lyrics. Lyrics only come from what the host pastes or uploads for each song (authorized lyrics). Audio also comes only from files the host uploads. The app ships with song *titles* only.
- When this spec and the design canvas disagree, this spec wins on behavior and the canvas wins on visual styling. Raise any real conflict with the host and don't guess.

---

## 1. Product overview

A party game for a real-life gathering. Angel is the **only host** and runs everything from one laptop connected to a TV or projector. Other people are **players**: they don't have accounts, devices or logins. They take part by shouting answers and singing.

### One round = two consecutive stages

1. **Guess the Song.** A short audio clip plays with no title and no lyrics shown. Players shout their guesses. The host controls the music, picks the player who guessed correctly and confirms. The song title and its lyrics are then revealed.
2. **Sing the Song.** The player who guessed correctly sings. The lyrics are shown at first so they can follow along. The host progressively hides lyrics (line by line, or everything that's left) and can stop the background music at any moment. The player carries on from memory. The host judges and awards points.

The game runs for up to 20 rounds (one per song in the collection). The scoreboard shows the leader throughout and the **winner** at the end.

---

## 2. Users and environment

| Role | Description |
|---|---|
| Host | The only operator. Registers players, controls music, lyrics and game flow, judges and awards points. |
| Players | Registered by name only. No devices and no interaction with the app. |
| Audience / room | Watches the TV. Sees the same screen the host works on. |

- **Display:** a laptop mirrored to a TV or projector, so **16:9**. The design frames are **1600×900**. The UI must scale cleanly to 1920×1080 and 1366×768 and read well from across a room.
- **Single screen:** the room sees the "stage". The host works the controls from a bottom control dock on each stage screen, and can open a full **Host control panel** for everything else.
- **Must work offline at the party** once it's loaded (no dependence on network for audio, lyrics or state).

---

## 3. Game flow (state machine)

```
SETUP (Main dashboard)
  └─ host registers players, checks songs/uploads, picks Random or Manual
  └─ START GAME ───────────────────────────────┐
                                               ▼
ROUND n — STAGE 1: GUESSING
  - song selected (random or manual), title hidden
  - host: Play / Pause / Resume / Stop / Replay / Next / Previous / Random
  - host selects the player who guessed correctly → CONFIRM CORRECT ANSWER
  - (alternate: "Nobody got it · Reveal title" → reveal title, no singer, go to round end)
                                               ▼
ROUND n — REVEAL
  - show song title + lyrics
  - host: START SINGING
                                               ▼
ROUND n — STAGE 2: SINGING
  - lyrics shown; host hides line by line / hides remaining / hides all / reveals
  - host can stop background music at any time
  - host awards points (preset or custom) → AWARD POINTS
                                               ▼
ROUND END → Scoreboard available
  - NEXT ROUND → Stage 1 with next song
  - RESTART ROUND → reset this round's stage state, same song, no points kept from this round
  - END GAME (or all 20 songs played) → WINNER screen
```

Rules:
- A song **must not repeat** until all 20 have been played, unless the host uses **Reset collection**.
- **Restart round** replays the same song from Stage 1. Points awarded in that round are reverted.
- Manual point adjustments (+/−) on the scoreboard are allowed at any time.

---

## 4. Functional requirements

### 4.1 Song collection

Default collection of 20 songs (titles only, in this order):

| # | Title |
|---|---|
| 01 | I Want It That Way |
| 02 | Tearin' Up My Heart |
| 03 | Boulevard of Broken Dreams |
| 04 | Wonderwall |
| 05 | Harana |
| 06 | 214 |
| 07 | I'm With You |
| 08 | California Gurls |
| 09 | Chiksilog |
| 10 | Until I Found You |
| 11 | Pasilyo |
| 12 | Ikaw Lang |
| 13 | Blinding Lights |
| 14 | Somebody That I Used to Know |
| 15 | Sweet Caroline |
| 16 | Sugar |
| 17 | Torn |
| 18 | Kung Siya Man |
| 19 | Total Eclipse of the Heart |
| 20 | No One |

Requirements:
- **Selection modes:** Random (default) or Manual. Manual lets the host pick any **unplayed** song from the list. Random picks uniformly from unplayed songs.
- **No repeats:** track played songs. Played songs can't be picked again until reset. Show "X of 20 played".
- **Reset collection:** clears the played list (confirm first).
- **Per-song uploads (song library):**
  - **Audio file:** MP3, M4A or WAV. Stored locally so it works offline.
  - **Clip start time:** set after upload (where in the track the guessing clip starts). The default clip length is **30 seconds** (the design shows a "0:30 clip").
  - **Authorized lyrics:** pasted text, **one lyric line per row**. Blank rows are ignored (or treated as stanza breaks, which is an open question).
- **Readiness indicators:** each song shows an Audio dot (blue) and a Lyrics dot (pink). Filled and glowing means uploaded; a hollow ring means missing.
- A song with no audio can't be played. Warn the host if it's selected. A song with no lyrics can still be played, but the lyrics area shows an empty state.

### 4.2 Players and scoring

- The host registers all players **before starting**: type a name, then **Add**. Each player can be removed (✕). Names must be unique (case-insensitive) and non-empty.
- Players get an initial-letter avatar in a rotating neon color (purple, blue, pink).
- Scores start at 0.
- **Award points** after singing: preset buttons **+1, +3, +5, +10**, or a **custom** number input. Then "Award +N to {Player}".
- **Manual adjustment:** each scoreboard row has − and + buttons (1 point each).
- **Leader:** the highest-scoring player is highlighted (gold border, crown) as **Top scorer** during the game.
- **Winner:** at game end, show "And the winner is…" with a **WINNER** badge, the player's name, total points and stats (songs guessed, songs sung).
- **Ties (open question):** proposed behavior is to show co-winners side by side.

### 4.3 Host controls (complete list)

All controls must be reachable from the host UI. Stage screens show the relevant subset in the bottom dock, and the **Host control panel** shows all of them.

**Music**
| Control | Behavior |
|---|---|
| Play | Start the current song from its clip start. |
| Pause | Pause at the current position. |
| Resume | Continue from the paused position. |
| Stop | Stop and reset the position to the clip start. |
| Replay | Restart the clip from the clip start and play. |
| Next Song | Move to the next unplayed song (in Manual mode, the next in list order) and reset the round to Stage 1. |
| Previous Song | Go back to the previously played song. |
| Random Song | Pick a random unplayed song. |

**Lyrics** (Stage 2)
| Control | Behavior |
|---|---|
| Show Lyrics | Show the lyrics panel (respecting lines that are already hidden). |
| Hide Lyrics | Hide the whole lyrics panel and show the "NO LYRICS! Keep singing from memory" state. |
| Reveal All | Un-hide every line and show the panel. |
| Hide Next Line | Hide the first still-visible line after the current line. |
| Hide Remaining Lyrics | Hide every line after the current line. |

**Game**
| Control | Behavior |
|---|---|
| Select Player | Choose the player who guessed correctly (single select). |
| Confirm Correct Answer | Lock the singer, reveal title + lyrics, end Stage 1. |
| Start Singing | Enter Stage 2. |
| Award Points | Add the chosen points to the singer. |
| Next Round | Go to the next song's Stage 1. |
| Restart Round | Reset the current round to Stage 1 (same song; revert this round's points). |

Also present in the design: **Reset collection**, **Nobody got it · Reveal title**, **End game & show winner**, **View scoreboard**, **Back to stage**, **All controls**.

### 4.4 Lyrics display (karaoke)

- Lines are numbered (01, 02, …) and shown in a large, readable karaoke style.
- **Current line:** bigger (≈40px at 1600w), white, with a pink fill sweeping left to right to show progress, plus a soft pink glow.
- **Upcoming lines:** ≈30px, light lavender (#E9D5FF).
- **Past lines:** ≈30px, muted (#8E82B8).
- **Hidden lines:** replaced by three rounded placeholder bars plus the word "hidden", so the singer sees that a line exists but not its words.
- The current line advances manually (open question: host-driven "next line" vs. time-synced; manual is the default since uploaded lyrics have no timings).
- A status pill shows **Music playing** (green dot) or **Music stopped · sing from memory!** (amber).

---

## 5. Screens (from the approved design canvas)

All screens are 16:9 with 32–48px outer padding and the shared neon theme (section 6).

### 5.1 Main game dashboard (setup)
- **Header:** mic logo tile (pink glow) + title "Guess the Song **&** Sing It" (Audiowide), subtitle "Host dashboard · Party night". On the right are the pills "Round 0 of 20" (blue) and "HOST MODE" (purple).
- **Three-column body:**
  1. **Players** (380px): count ("6 registered"), name input + **Add** button, player list (avatar, name, remove ✕).
  2. **Song collection** (fluid): legend (Audio dot, Lyrics dot, "0 of 20 played"), the 20 songs in a 2-column list (number, title, audio dot, lyrics dot), and a helper line about hollow dots.
  3. **Right column** (400px): "How songs are picked" (Random / Manual toggle, "No song repeats until all 20 are played", **Reset collection**), a stats tile (Players · Songs · Stages), and a big **START GAME** button (purple→pink, "Round 1 · Guess the Song").
- A decorative waveform strip runs along the bottom edge.

### 5.2 Guess the Song (Stage 1)
- **Header:** "STAGE 1 · GUESS THE SONG" pill (blue), "Round 3 of 20", and the game title on the right.
- **Center stage:** a vinyl record graphic with a pink "?" label, the headline **NAME THAT SONG!** (≈76px, glowing), the subtext "Shout the title — first correct answer gets to sing it.", a large multi-color waveform (purple → blue → pink), and clip progress (0:12 … "0:30 clip").
- **Right panel "Who guessed it?"** (380px): a grid of player buttons (single select, with a pink glow when selected), the note "Title stays hidden until you confirm", the primary **✓ Confirm correct answer** button (pink), and the secondary **Nobody got it · Reveal title**.
- **Bottom dock (music):** status ("Playing · Song #? (hidden)"), Previous, Replay, a **big round Play/Pause** (purple glow), Stop (pink), Next and Random, plus **Restart round** and **All controls**.
- The song title must never appear on this screen before confirmation, including in the dock.

### 5.3 Singing Challenge (Stage 2)
- **Header:** "STAGE 2 · SING IT" pill (pink), round label, and the music status pill.
- **Singer + song:** mic avatar (pink glow), "{Player} is on the mic", and the song title (≈56px, glowing).
- **Lyrics panel:** karaoke display (section 4.4), or the "NO LYRICS!" state when hidden.
- **Right panel "Judge the performance"** (360px): +1 / +3 / +5 / +10 (single select, blue glow), a "Custom points" number input, **Award +N to {Player}** (blue), **View scoreboard** and **Next round** (purple).
- **Bottom dock:** a LYRICS group (Show lyrics, Hide lyrics, Reveal all, **Hide next line** as the primary pink button, Hide remaining) and a MUSIC group (**Stop music** / Resume music, amber).

### 5.4 Host control panel
- **Header:** "Host control panel", subtitle "Everything the host needs, in one place. Opens over the stage; the room keeps seeing the game.", and **Back to stage**.
- **Three control groups** (each a card of 2-column icon buttons): **Music** (8, purple, Play is the primary), **Lyrics** (5, pink, Hide next line is the primary), **Game** (6, blue, Confirm answer is the primary).
- **Now playing card:** song title, "Song 01 · title hidden from the room until confirmed", a progress bar, and the stat tiles Played (3 / 20) and Singer.
- **Song library:** a song selector, an audio drop zone ("Drop an audio file or browse · MP3, M4A or WAV · set clip start time after upload"), an authorized-lyrics textarea ("one line per row") and **Save song**.
- ⚠️ **Note from the canvas:** in the current canvas, the three control-group cards were moved from this screen into the Main dashboard's middle column, where they render empty. Confirm with the host whether the control grid belongs on the Host control panel (as specified here), on the Main dashboard, or both.

### 5.5 Player scoreboard
- **Header:** "Scoreboard" (or "And the winner is…" at game end) and a round pill ("After round 3 of 20" or "Game over · 20 of 20").
- **Left card** (560px, pink border glow): gold crown, a **TOP SCORER** / **WINNER** badge, a large avatar, the name (≈64px), "34 points" and the stat line "6 songs guessed · 5 sung from memory".
- **Right: Rankings.** A row per player: rank (gold for #1), avatar, name, score bar (relative to the leader), score, and − / + buttons. The #1 row has a gold border.
- **Footer:** **End game & show winner** (secondary) and **Next round** (primary purple).

---

## 6. Visual design system

**Theme:** modern neon music party, with a dark concert stage, spotlight beams, waveforms, microphone graphics and glowing buttons. Never put lyrics or titles in low contrast.

### Colors
| Token | Hex | Use |
|---|---|---|
| `bg` | `#0A0614` | Page background |
| `panel` | `rgba(20,12,38,.85–.92)` (≈ `#140C26`) | Cards, docks |
| `purple` | `#A855F7` | Primary, music, Start/Next round |
| `purple-light` | `#C4B5FD` / `#E9D5FF` | Purple headings, text on purple tint |
| `blue` | `#38BDF8` | Stage 1, judging, audio dot |
| `blue-light` | `#7DD3FC` / `#BAE6FD` | Blue headings / text |
| `pink` | `#F472B6` | Stage 2, lyrics, confirm, lyrics dot |
| `pink-light` | `#F9A8D4` / `#FBCFE8` / `#FCE7F3` | Pink headings / text |
| `gold` | `#FBBF24` / `#FDE68A` | Leader, crown, "music stopped" |
| `green` | `#22C55E` | "Playing" status dot |
| `text` | `#F5F3FF` | Body text |
| `text-soft` | `#D8CFF5` | Secondary text |
| `muted` | `#B8AEDB` | Helper text (passes 4.5:1 on bg) |
| `dim` | `#8E82B8` | Past/hidden lyric lines, ranks |

**Background:** `bg` plus 2–3 large radial "spotlight" ellipses in purple, blue and pink at 20–32% opacity (top corners and bottom center), like stage lighting.

**Glow:** `box-shadow: 0 0 20–40px rgba(color,.5–.8)` on primary buttons, active selections, the record and avatars. `text-shadow: 0 0 18–24px` on display headings.

### Typography
- **Display / headings / numbers:** *Audiowide* (Google Fonts), weight 400.
- **Body / UI:** *Outfit* 400–800 (Google Fonts).
- Bundle both fonts locally for offline use.
- Sizes at 1600×900: hero 76px · song title 56px · screen titles 34–40px · card titles 22–24px · body/buttons 18–22px · helper 15–17px. **Never below 15px.**

### Components
- **Buttons:** min height 44px (dock and control buttons 54–60px, primary CTAs 66–76px), radius 12–16px, labels 18–22px bold. Primary = solid fill + glow; secondary = 1px tinted border on transparent; icon-only = 56×56 with `aria-label`.
- **Pills:** radius 999px, 1px colored border, tinted fill, 18px bold uppercase for stage labels.
- **Cards:** radius 24px, 1px border in the section's color at ~35–45% opacity.
- **Selection groups** (player picker, points): real radio semantics (`role="radiogroup"` / `aria-checked`). Selected = 2px colored border + tinted fill + glow.
- **Waveform:** vertical bars with rounded tops in the theme colors (animated while audio plays; static when paused or stopped).
- **Icons:** inline stroke SVG (2–2.2px stroke, round caps) for play, pause, stop, replay, previous, next, shuffle, eye, eye-off, list, user, check, mic, star, arrow and restart. **No emoji.**

### Accessibility
- Text contrast is at least 4.5:1, and colors that carry meaning also differ in lightness.
- Use real `<button>`, `<input>` + `<label>` and `<select>` elements, with `aria-label` on icon-only buttons and `aria-hidden` on decorative SVGs.
- Visible focus rings.

---

## 7. Data model (suggested)

```ts
type Song = {
  id: string;            // "01".."20"
  title: string;
  audio?: { blobKey: string; fileName: string; mime: string; durationSec: number };
  clipStartSec: number;  // default 0
  clipLengthSec: number; // default 30
  lyrics: string[];      // host-provided, one entry per line; [] if none
};

type Player = { id: string; name: string; colorIndex: 0 | 1 | 2; score: number;
                guessed: number; sung: number };

type RoundStage = 'guessing' | 'revealed' | 'singing' | 'ended';

type Round = {
  number: number;           // 1..20
  songId: string;
  stage: RoundStage;
  singerId?: string;        // set on confirm
  pointsAwarded: number;    // reverted on restart
  lyrics: { panelVisible: boolean; currentLine: number; hiddenLines: number[] };
  music: { status: 'playing' | 'paused' | 'stopped'; positionSec: number };
};

type GameState = {
  phase: 'setup' | 'playing' | 'finished';
  selectionMode: 'random' | 'manual';
  players: Player[];
  songs: Song[];
  playedSongIds: string[];
  history: string[];        // for Previous Song
  round?: Round;
};
```

**Persistence:** save `GameState` (minus audio blobs) to `localStorage` after every change, so a page refresh mid-party loses nothing. Store audio files in **IndexedDB**, keyed by `blobKey`. Provide a "New game" action that clears players and scores but keeps the song library.

---

## 8. Technical approach (recommended defaults; confirm before starting)

- **Stack:** React + Vite + TypeScript, plain CSS or Tailwind with the tokens above as CSS variables. A static build with no backend, deployable to Vercel or run locally (`npm run build && npx serve dist`).
- **Audio:** an HTML5 `<audio>` element driven by state (set `currentTime` to the clip start; auto-stop at clip end during Stage 1). Optionally use the Web Audio `AnalyserNode` for a live waveform.
- **State:** a single reducer (`useReducer`) or a small store (e.g. Zustand) implementing the state machine in section 3. Every host control is one action.
- **Routing:** screen is derived from state (`phase` + `round.stage`), not URLs. The Host control panel is an overlay.
- **No network at runtime:** fonts and assets are bundled locally.

### Suggested structure
```
src/
  app/            state machine, reducer, persistence (localStorage + IndexedDB)
  audio/          audio controller, waveform
  screens/        MainDashboard, GuessSong, SingChallenge, HostPanel, Scoreboard
  components/     NeonButton, Pill, Card, PlayerAvatar, Waveform, LyricsKaraoke, ControlDock
  data/songs.ts   the 20 default titles (no lyrics)
  styles/         tokens.css (colors, fonts, glows)
```

---

## 9. Acceptance checklist

- [ ] Host can add and remove players before starting. Start is disabled with fewer than 1 player.
- [ ] All 20 titles are listed. Audio and lyrics indicators reflect the uploads.
- [ ] Audio upload + clip start + lyrics paste persist across a page reload, offline.
- [ ] Random mode never repeats a song until all 20 are played. Reset collection clears this.
- [ ] Manual mode only offers unplayed songs.
- [ ] All 8 music controls behave as in section 4.3.
- [ ] The title is never visible to the room during Stage 1.
- [ ] Confirm reveals the title and lyrics, and records the guesser.
- [ ] All 5 lyrics controls behave as in section 4.3. The hidden-line placeholder shows.
- [ ] The music can be stopped and resumed during singing, and the status pill updates.
- [ ] Preset and custom points award correctly. The +/− adjustments work.
- [ ] Restart round reverts that round's points and returns to Stage 1 on the same song.
- [ ] The leader is highlighted. The winner screen appears at game end or after 20 songs.
- [ ] Text is readable on a TV from across a room at 1366×768 through 1920×1080.
- [ ] No lyrics are bundled anywhere in the codebase.

---

## 10. Open questions for the host

1. **Control grid placement:** the canvas currently has the Music/Lyrics/Game control cards moved onto the Main dashboard. Should they live on the Host control panel (as specified), the dashboard, or both?
2. **Clip length:** is 30 seconds the right default? Should it be set per song?
3. **Current-line advance:** should the host tap to advance the highlighted lyric line (default), or should lines be time-synced?
4. **Ties at game end:** co-winners, or a sing-off?
5. **Point presets:** keep +1 / +3 / +5 / +10?
6. **Tech stack:** is React + Vite (static, offline) on Vercel OK?

---

## Appendix: sample data used in the design (not real data)

- Players: Bea, Joey, Mika, Paolo, Tin, Carlo.
- Scores on the scoreboard mock: Bea 34, Joey 28, Mika 21, Paolo 17, Tin 12, Carlo 8.
- In the Main mock, songs 09 and 17 have no audio, and songs 09, 12 and 17 have no lyrics (to show the hollow-dot state).
- Lyric lines in the Singing mock are placeholders ("Lyric line N from the uploaded lyrics").
