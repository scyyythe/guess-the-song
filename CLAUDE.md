# CLAUDE.md — Guess the Song and Sing It

Project specification for a single-host party game web app. It describes the game **as built**; keep it in step with the code when behavior changes. Read this whole file before writing code.

---

## 0. Status and ground rules

- **Current phase: built and in use.** The design (canvas "Guess the Song and Sing It — Design Review", https://claude.ai/artifact/5oDT7QTegiDNgkKPe4bqv6) was approved by the host (Angel), and the full game is on `main`. New work is changes and additions the host asks for.
- **Scope is one game only:** *Guess the Song and Sing It*, played as two consecutive stages each round. Don't build other games, mini-games, modules, lobbies or anything the host hasn't asked for. The only sign-in is the host's optional cloud backup (section 4.6); players never have accounts.
- **Lyrics and copyright:** never bundle, hard-code, scrape or generate song lyrics. Lyrics only come from what the host pastes or uploads for each song (authorized lyrics, plain or timed `.lrc`). Audio also comes only from files the host uploads. The app ships with song *titles* only. Test fixtures use made-up lines ("Timed line one").
- When this spec and the design canvas disagree, this spec wins on behavior and the canvas wins on visual styling. Raise any real conflict with the host and don't guess.
- Git: push to `main` only when the host asks for it.

---

## 1. Product overview

A party game for a real-life gathering. Angel is the **only host** and runs everything from one laptop connected to a TV or projector. Other people are **players** (often groups, e.g. "Group 1"): they don't have accounts, devices or logins. They take part by shouting answers and singing.

### One round = two consecutive stages

1. **Guess the Song.** The song plays (the whole song, from its start point) with no title and no lyrics shown. Players shout their guesses. The host controls the music, picks the player who guessed correctly and confirms. The song title and its lyrics are then revealed.
2. **Sing the Song.** The player who guessed correctly sings. The lyrics are shown at first so they can follow along; with a timed lyrics file the current line follows the music. The host progressively hides lyrics (line by line, or everything that's left) and can stop the background music at any moment. The player carries on from memory. The host judges and awards points.

The game runs for one round per song in the collection (21 by default). The scoreboard shows the leader throughout and the **winner** (or co-winners) at the end.

---

## 2. Users and environment

| Role | Description |
|---|---|
| Host | The only operator. Registers players, controls music, lyrics and game flow, judges and awards points. Optionally signs in to back the game up to the cloud. |
| Players | Registered by name only. No devices and no interaction with the app. |
| Audience / room | Watches the TV. Sees the same screen the host works on. |

- **Display:** a laptop mirrored to a TV or projector, so **16:9**. Screens are laid out on a fixed **1600×900** stage that is scaled (CSS transform) to fit the window, so it works from 1366×768 to 1920×1080 and reads well from across a room.
- **Single screen:** the room sees the "stage". The host works the controls from a bottom control dock on each stage screen, the keyboard shortcuts (section 4.5), and a full **Host control panel** overlay for everything else.
- **Works offline at the party** once loaded: audio, lyrics, fonts and state are all local. The cloud backup is optional and only syncs when there is internet.

---

## 3. Game flow (state machine)

The screen is derived from `phase` + `round.stage`; there is no URL routing.

```
SETUP (Main dashboard)
  └─ host registers players, checks songs/uploads, picks Random or Manual
  └─ START GAME ───────────────────────────────┐
                                               ▼
ROUND n — STAGE 1: GUESSING            (screen: GuessSong)
  - song selected (random, or the host's manual pick), title hidden
  - host: Play / Pause / Resume / Stop / Replay / Next / Previous / Random
  - the whole song plays from its start point to the end (no clip length)
  - host selects the player who guessed correctly → CONFIRM CORRECT ANSWER
  - (alternate: "Nobody got it · Reveal title" → song marked played, no singer, round end)
                                               ▼
ROUND n — REVEAL                        (screen: SingChallenge, stage "revealed")
  - show song title + lyrics; music pauses if it was playing
  - host: START SINGING
                                               ▼
ROUND n — STAGE 2: SINGING              (screen: SingChallenge, stage "singing")
  - music restarts from the start point (if the song has audio) and plays through
  - lyrics shown; timed lyrics advance with the music; host hides / reveals lines
  - host can stop and resume the background music at any time
  - host awards points → AWARD POINTS (ends the round)
                                               ▼
ROUND END                               (screen: Scoreboard)
  - NEXT ROUND → Stage 1 with the next song
  - RESTART ROUND → same song from Stage 1, this round's results reverted
  - END GAME (or no unplayed songs left) → WINNER screen (phase "finished")

From any in-game screen: EXIT GAME (after a confirmation) → back to SETUP.
```

Rules:
- A song is marked **played when its title is revealed** (confirm or "Nobody got it"). Skipping a song in Stage 1 with Next/Random doesn't use it up.
- A song **must not repeat** until all 20 have been played, unless the host uses **Reset collection**.
- **Restart round** replays the same song from Stage 1: the song is unmarked, and the singer's points, "guessed" and "sung" counts from this round are reverted.
- **Previous song** goes back to the last revealed song (unmarking it) and replays it from Stage 1; points already won on it are kept.
- **Exit game** returns to the dashboard: players and the song library are kept; scores, stats, played songs and history are cleared.
- **New game** (on the winner screen) clears players and scores but keeps the song library.
- Manual score adjustments (+/−, never below 0) on the scoreboard are allowed at any time during or after a game.

---

## 4. Functional requirements

### 4.1 Song collection

Default collection of 21 songs (titles only, in this order, from `src/data/songs.ts`; the host's own list, given on 2026-12-07). The host can then add, rename and delete songs (see below):

| # | Title |
|---|---|
| 01 | I Want It That Way |
| 02 | Tearin' Up My Heart |
| 03 | Boulevard Of Broken Dreams |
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
| 14 | Alone |
| 15 | Sweet Caroline |
| 16 | Sugar |
| 17 | Torn |
| 18 | Kung Siya Man |
| 19 | Total Eclipse of the Heart |
| 20 | No one |
| 21 | Bleeding Love |

Requirements:
- **Editing the list** (dashboard → **Edit songs** dialog):
  - **Rename** a title in place (Enter or leaving the field saves).
  - **Delete** a song after an inline confirmation. Its audio is removed too, and it drops out of the played list and history.
  - **Add** a song at the end; it starts with no audio, no lyrics and a start point of 0:00.
  - Titles must be non-empty, at most 80 characters and unique (case-insensitive). The list holds up to 100 songs.
  - The song on stage during a game can't be deleted. With no songs, the game can't start.
  - Songs keep a stable internal `id`; the number the room sees ("01", "02", …) is the song's position in the list, so numbers close up after a delete.
- **Upgrading an old list:** a saved list that is still exactly the first 20-song default (Boulevard of…, Somebody That I Used to Know, No One) moves to the current default on load: titles change only on songs with no audio or lyrics, and Bleeding Love is added as song 21. Edited lists are never changed.
- **Import audio files** (button in the Edit songs dialog): the host picks many MP3/M4A/WAV files at once. Each file is matched to a song by its name (`src/app/importMatch.ts`):
  - Bracketed notes like "(Karaoke Version)" are dropped, and either side of "Artist - Title" can be the title.
  - The best match must score at least 0.8 (exact match, small spelling differences such as "CHICKSILOG" → Chiksilog, or a longer title inside the name).
  - Each song gets at most one file.
  - A review list shows each file with its song: the host can change it, choose "Add as a new song" (with a suggested title) or "Skip". Two files on one song, or a bad new title, block the import.
  - A toggle says what the files are: **Karaoke tracks (no singing)** (the default; fills each song's main audio) or **Vocal versions (with singing)** (fills each song's optional vocal version, section 4.4).
  - Importing stores each file in IndexedDB, reads its duration, replaces any older file in that slot on that song, and creates the new songs. Start points stay at 0:00 (and vocal sync at 0) until the host sets them in the Song library.
- **Titles are hidden on the dashboard by default**, because the room sees that screen. Each row shows its number, a masked bar and the readiness dots. **Show titles** / **Hide titles** toggles them for the host; they are hidden again after every reload.
- **Selection modes:** Random (default) or Manual.
  - Random picks uniformly from unplayed songs.
  - Manual: on the dashboard the host picks the first song from the unplayed songs; after that, Next / Next round take the next unplayed song in list order. The host can also jump to any unplayed song from the Host control panel ("Play a specific song next…").
- **No repeats:** played songs can't be picked again until reset. The dashboard shows "X of N played".
- **Reset collection:** clears the played list (after a confirmation).
- **Per-song settings (Song library, in the Host control panel):**
  - **Karaoke track** (no singing): MP3, M4A or WAV (drop or browse). Stored in IndexedDB so it works offline; its duration is read on upload. Played in full in Stage 1, and in Stage 2 once the lyrics are hidden.
  - **Vocal version** (with singing, optional): the same song with the singer's voice. It needs the karaoke track too. In Stage 2 it plays while the lyrics are shown (section 4.4). **Vocal sync (sec)** is how many seconds the karaoke track runs ahead of the vocal version (karaoke time = vocal time + sync; may be negative; at most ±600), for files that don't start at the same moment. Once the song has a saved vocal version, Vocal sync saves as the host types (no Save song needed) and takes effect at once, even mid-song.
  - **Start at** (m:ss, default 0:00): where the song starts playing in both stages (stored as `clipStartSec`). The song then plays to its end; there is no clip length (removed 2026-12-09 at the host's request).
  - **Authorized lyrics:** pasted text, one lyric line per row (blank rows are ignored), or an attached **lyrics file** (`.lrc` or `.txt`) via **Attach lyrics file**.
    - Text is treated as **timed (LRC)** when it has at least as many `[mm:ss.xx]` rows as plain rows. Tag rows like `[ar:…]` and stamps with no text are skipped; a row with several stamps repeats the line; `[offset:±ms]` is honored (positive = earlier).
    - The library shows whether a song's lyrics are timed ("Timed · N lines follow the music") or plain ("N lines · you move the line"). Timed lyrics are shown back in the textarea as LRC.
    - Saving warns when timed lyrics run past the end of the uploaded track.
    - **Time lyrics** (button next to Attach lyrics file; needs lyrics and a track): a dialog where the host times their own lines by tapping along. It plays the vocal version if there is one (the singing shows where lines start), else the karaoke track, from 0:00.
      - The dialog shows the line being sung and the next line; the host taps **Space** / **Enter** (or the big TAP button) the moment each line starts. **Backspace** (Undo tap) removes the last tap and goes back 3 seconds (never before the line before it); **P** pauses; Esc cancels. The game's shortcuts are blocked while it's open, and game music that was playing is paused.
      - After the last line: **Check** plays the song with the line following the taps; **Earlier / Later 0.1 s** moves every line; **Start over**; **Use these timings** writes the lines back into the textarea as LRC (taps on the vocal version are moved by the vocal sync into karaoke-track time). **Save song** keeps them.
      - Nothing is fetched: the words are the host's text and the times are the host's taps.
  - **Save song** stores the karaoke track, the vocal version, start point, vocal sync and lyrics together.
  - The library never preselects the song currently hidden in Stage 1, so its title can't leak to the room.
- **Readiness indicators:** each song shows an Audio dot (blue) and a Lyrics dot (pink). Filled and glowing means uploaded; a hollow ring means missing.
- A song with no audio can't be played; the host is warned. A song with no lyrics can still be played, but the lyrics area shows an empty state.

### 4.2 Players and scoring

- The host registers players **before starting**: type a name, then **Add** (or Enter). Each player can be removed (✕). Names must be unique (case-insensitive), non-empty and at most 24 characters. Players can't be added once the game has started.
- Players get an initial-letter avatar in a rotating neon color (purple, blue, pink).
- Scores start at 0. Start is disabled with fewer than 1 player.
- **Award points** after singing: a **+1** preset button, or a **Custom points** number input (1–100). Then "Award +N to {Player}". Awarding adds the points, counts a song "sung" for the singer and ends the round.
- **Manual adjustment:** each scoreboard row has − and + buttons (1 point each; never below 0).
- **Leader:** the highest-scoring player is highlighted (gold border, crown) as **Top scorer** during the game. No leader is shown while every score is 0.
- **Winner:** at game end, show "And the winner is…" with a **WINNER** badge, the player's name, total points and stats (songs guessed, songs sung). **Ties:** co-winners are shown side by side.
- Point labels use "1 point" / "N points".

### 4.3 Host controls (complete list)

All controls are reachable from the host UI. Stage screens show the relevant subset in the bottom dock, and the **Host control panel** shows all of them.

**Music**
| Control | Behavior |
|---|---|
| Play | Start the current song from its start point. |
| Pause | Pause at the current position. |
| Resume | Continue from the paused position. |
| Stop | Stop and reset the position to the start point. |
| Replay | Restart the song from its start point and play. |
| Next Song | Move to another unplayed song (Manual mode: the next in list order) and reset the round to Stage 1. |
| Previous Song | Go back to the previously revealed song (see section 3). |
| Random Song | Pick a random unplayed song. |

**Lyrics** (Stage 2)
| Control | Behavior |
|---|---|
| Show Lyrics | Show the lyrics panel (respecting lines that are already hidden). |
| Hide Lyrics | Hide the whole lyrics panel and show the "NO LYRICS! Keep singing from memory" state. |
| Reveal All | Un-hide every line and show the panel. |
| Hide Next Line | Hide the first still-visible line after the current line. |
| Hide Remaining Lyrics | Hide every line after the current line. |
| Next line / Previous line | Move the current line by hand (also works with timed lyrics). |
| Back / Forward 5 s | Music group of the Stage 2 dock (and Shift + ← / →): move the song 5 seconds while singing, with the position ("1:05 / 3:58") between the buttons. Both tracks move together and timed lyrics jump to the line at the new point. Disabled before singing starts and when the music is stopped. |

**Game**
| Control | Behavior |
|---|---|
| Select Player | Choose the player who guessed correctly (single select). |
| Confirm Correct Answer | Lock the singer, count a "guessed" for them, reveal title + lyrics, end Stage 1. |
| Nobody got it | Reveal the title with no singer and end the round. |
| Start Singing | Enter Stage 2. |
| Award Points | Add the chosen points to the singer and end the round. |
| Next Round | Go to the next song's Stage 1. |
| Restart Round | Reset the current round to Stage 1 (same song; revert this round's results). |

Also present: **Reset collection**, **End game & show winner**, **View scoreboard**, **Back to stage**, **All controls**, **Exit game** (every in-game header, with a "Keep playing" / "Exit to dashboard" confirmation), **New game** (winner screen) and **Cloud backup** (section 4.6).

### 4.4 Lyrics display (karaoke)

- **One line at a time:** only the current line is on screen, centered and large (≈60px at 1600w, wrapping if long), with its number (01, 02, …) and a "Line N of M" counter under it. Past and upcoming lines are never shown.
- **Current line:** white, with a pink fill sweeping left to right to show progress, plus a soft pink glow.
  - With **timed lyrics**, the sweep lasts as long as the line is sung, and pauses when the music isn't playing.
  - With plain lyrics, the sweep uses a default pace (about 6 seconds).
- **Hidden lines (blanks):** when the current line is hidden, it is drawn as blanks, one glowing pink underline per word (its width follows the word's letter count), with the line's punctuation kept ("\_\_\_ \_\_\_\_, \_\_\_"). The words are never shown. Hide next line / Hide remaining hide upcoming lines in advance.
- **Music goes silent on a blank:** while singing with the lyrics panel shown, a hidden current line mutes the music (both tracks keep running, muted), so the singer sings that line alone. When the next shown line starts, the music comes back at the right point in the song. With timed lyrics this follows the music exactly; with plain lyrics the silence lasts until the host moves to a shown line. Lines are checked about every 40 ms while singing so blanks start on time. Hiding the whole panel (Hide lyrics) doesn't silence: it switches to the karaoke track as below.
- **Current-line advance:**
  - Plain lyrics: the host moves the line (arrow keys, dock arrows, panel buttons).
  - Timed lyrics: while singing and the music plays, the current line follows the music automatically. When the music stops, the line stays where it is. The host can still move it by hand. A note under the panel says "Lyrics follow the music while it plays".
- **Vocal version (music with lyrics):** when the song has a vocal version, both tracks play together during singing, kept in step (the vocal track is moved whenever it drifts more than 0.3 s from the karaoke track's time minus the vocal sync).
  - While the lyrics panel is shown, the room hears the **vocal version**; the karaoke track runs muted underneath.
  - **Hide lyrics** switches instantly to the **karaoke track** at the same point in the song, so the singer carries it alone; **Show lyrics** switches back to the vocals. Hiding single lines does not switch.
  - Stop music stops both; Resume resyncs them. If the vocal version ends early or hasn't loaded yet, the karaoke track plays.
  - The note under the lyrics panel adds "Vocals play while the lyrics show · Hide lyrics switches to the karaoke track".
- A status pill shows **Music playing** (green dot) or **Music stopped · sing from memory!** (amber). It appears only in the singing stage. For a song with a vocal version it reads **Music playing · with vocals** or **Music playing · karaoke**. On a blank line it reads **Music silent · sing the blank!** (pink). With lines hidden, the note under the lyrics panel adds "The music goes silent on blank lines".

### 4.5 Keyboard shortcuts (host)

Ignored while typing in a field and while a dialog that blocks shortcuts (Exit game, Cloud backup) is open. The list is in the Host control panel and the README.

| Key | Action |
|---|---|
| Space | Play / pause the music |
| 1–9 | Select the player who guessed |
| C | Confirm correct answer |
| G | Start singing |
| ↓ / → | Next lyric line |
| ↑ / ← | Previous lyric line |
| H | Hide next line |
| Shift + H | Hide remaining lyrics |
| Shift + ← / Shift + → | Song back / forward 5 seconds (singing stage) |
| L | Show / hide lyrics |
| A | Reveal all lyrics |
| S | Scoreboard |
| K | All controls (Host control panel) |
| Esc | Close the overlay / back to stage |

### 4.6 Cloud backup (optional, Supabase)

- The game always runs from the laptop's browser (localStorage + IndexedDB). Cloud backup is an extra copy.
- **Cloud backup** button: in the dashboard header and in the Host control panel's Now playing card. Its status reads Cloud backup (signed out), Checking…, Choose backup, Backing up…, Backed up, Offline, Backup failed, or "Copying N songs…".
- **Sign-in:** the host enters an email and gets a **magic link** (PKCE flow); the link must be opened on the same laptop. Players never sign in.
- **What is backed up:** the whole `GameState` (players, scores, round, played songs, history, per-song start points and lyrics with timings), with playback status left out (music is stored as stopped). Audio files go to Supabase Storage.
- **Sync:**
  - About 2 seconds after any change, the state is upserted. Audio not yet in the cloud is uploaded, and cloud audio no longer used by any song is deleted.
  - Changes made offline are sent when the connection returns.
- **After sign-in:**
  - No cloud backup yet: the laptop's game is uploaded.
  - Backup identical to the laptop's game: nothing to do.
  - Laptop holds a blank game (setup, no players, no audio or lyrics, the default song list): the backup is restored automatically, including downloading missing audio into IndexedDB.
  - Otherwise: the host chooses **Use the cloud backup** or **Keep this laptop's game**. Nothing is uploaded until they choose.
- **Supabase project** "scyyythe's Project" (`ptylwkbyrvswzjfrknhq`). The URL and publishable key live in `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`); both are public by design. With them empty, the app builds with no cloud feature.
  - Table `public.host_games` (`user_id` uuid PK → `auth.users`, `state` jsonb, `updated_at`). RLS lets a host read and write only their own row; `anon` has no access.
  - Private bucket `song-audio` (50 MB per file, audio MIME types only), with one folder per host: `{user_id}/{blobKey}`. Storage policies limit each host to their own folder.
  - Auth → URL Configuration must list the app's addresses (Site URL and Redirect URLs, e.g. the Vercel address and `http://localhost:5173`), or the magic link opens the wrong address.

---

## 5. Screens

All screens are 16:9 with 32–48px outer padding and the shared neon theme (section 6). In-game screens share a header with the stage pill, the round label and **Exit game** on the right.

### 5.1 Main game dashboard (setup)
- **Header:** mic logo tile (pink glow) + title "Guess the Song **&** Sing It" (Audiowide), subtitle "Host dashboard · Party night". On the right are the **Cloud backup** button and the pills "Round 0 of 20" (blue) and "HOST MODE" (purple).
- **Three-column body:**
  1. **Players** (380px): count ("6 registered"), name input + **Add** button, player list (avatar, name, remove ✕).
  2. **Song collection** (fluid): legend (Audio dot, Lyrics dot, "0 of 20 played"), the songs in a 2-column list (number, masked title unless shown, audio dot, lyrics dot) that scrolls when it's longer than the card, a helper line about hollow dots, and the buttons **Show titles** / **Hide titles**, **Edit songs** (song list editor dialog) and **Song library** (opens the Host control panel). In Manual mode the list becomes a single-select picker of unplayed songs.
  3. **Right column** (400px): "How songs are picked" (Random / Manual toggle, "No song repeats until all 20 are played", **Reset collection**), a stats tile (Players · Songs · Stages), and a big **START GAME** button (purple→pink, "Round 1 · Guess the Song").
- A decorative waveform strip runs along the bottom edge.

### 5.2 Guess the Song (Stage 1)
- **Header:** "STAGE 1 · GUESS THE SONG" pill (blue), "Round 3 of 20", and Exit game.
- **Center stage:** a vinyl record with a pink "?" label (only the grooves spin while music plays), the headline **NAME THAT SONG!** (≈76px, glowing), the subtext "Shout the title — first correct answer gets to sing it.", a large multi-color waveform (animated only while playing), and song progress ("0:12 … 3:35": elapsed and the song's length from its start point).
- **Right panel "Who guessed it?"** (380px): a grid of player buttons (single select, with a pink glow when selected), the note "Title stays hidden until you confirm", the primary **✓ Confirm correct answer** button (pink), and the secondary **Nobody got it · Reveal title**.
- **Bottom dock (music):** status ("Playing · Song #? (hidden)"), Previous, Replay, a **big round Play/Pause** (purple glow), Stop (pink), Next and Random, plus **Restart round** and **All controls**.
- The song title must never appear on this screen before confirmation, including in the dock and the Host control panel.

### 5.3 Singing Challenge (reveal + Stage 2)
- **Header:** "STAGE 2 · SING IT" pill (pink), round label, the music status pill (singing stage only) and Exit game.
- **Singer + song:** mic avatar (pink glow), "{Player} is on the mic", and the song title (≈56px, glowing).
- **Lyrics panel:** karaoke display (section 4.4), or the "NO LYRICS!" state when hidden. With timed lyrics, the note "Lyrics follow the music while it plays" sits under it; with a vocal version, "Vocals play while the lyrics show · Hide lyrics switches to the karaoke track".
- **Right panel "Judge the performance"** (360px): the **+1** preset (blue glow when selected), a "Custom points" number input, **Award +N to {Player}** (blue), **View scoreboard** and **Next round** (purple). In the reveal stage a "Correct!" panel takes its place, with **START SINGING** and View scoreboard.
- **Bottom dock:** a LYRICS group (Show lyrics, Hide lyrics, Reveal all, **Hide next line** as the primary pink button, Hide remaining, previous/next line arrows) and a MUSIC group (back 5 s, the song position, forward 5 s, **Stop music** / Resume music in amber) plus All controls.

### 5.4 Host control panel (overlay)
- **Header:** "Host control panel", subtitle "Everything the host needs, in one place. Opens over the stage; the room keeps seeing the game.", and **Back to stage**.
- **Three control groups** (cards of 2-column icon buttons): **Music** (8, purple, Play is the primary), **Lyrics** (7 incl. previous/next line, pink, Hide next line is the primary), **Game** (Select player dropdown, Confirm answer as the primary, Start singing, Award, Next round, Restart round, Nobody got it; blue).
- **Now playing card:** the title (or "Title hidden" during Stage 1), a progress bar, stat tiles Played (3 / 20) and Singer, "Play a specific song next…", and the buttons Cloud backup, Scoreboard, End game and Reset collection.
- **Song library:** song selector (marks "(no audio)", "(no lyrics)", "(timed lyrics)", "(vocal)"), the karaoke drop zone ("Drop the karaoke track or browse · Karaoke track (no singing) · MP3, M4A or WAV"), the **Vocal version (with singing)** row ("Plays while the lyrics show · optional", with a remove button), Start at (m:ss) and Vocal sync (sec), the authorized-lyrics textarea with **Attach lyrics file**, **Time lyrics** and the timed/plain status, and **Save song**.
- **Shortcuts card:** the table from section 4.5.

### 5.5 Player scoreboard
- **Header:** "Scoreboard" (or "And the winner is…" at game end), a round pill ("After round 3 of 20" or "Game over · 20 of 20") and Exit game (when not opened as an overlay).
- **Left card** (560px, pink border glow): gold crown, a **TOP SCORER** / **WINNER** badge, a large avatar, the name (≈64px), "34 points" and the stat line "6 songs guessed · 5 sung from memory". Co-winners share the card.
- **Right: Rankings.** A row per player: rank (gold for #1), avatar, name, score bar (relative to the leader), score, and − / + buttons. The #1 row has a gold border.
- **Footer:** **End game & show winner** (secondary) and **Next round** (primary purple). On the winner screen: **New game**.
- Opened mid-round (S key / View scoreboard) it's an overlay with a way back to the stage.

---

## 6. Visual design system

**Theme:** modern neon music party, with a dark concert stage, spotlight beams, waveforms, microphone graphics and glowing buttons. Never put lyrics or titles in low contrast.

### Colors
| Token | Hex | Use |
|---|---|---|
| `bg` | `#0A0614` | Page background |
| `panel` | `rgba(20,12,38,.85–.92)` (≈ `#140C26`) | Cards, docks, dialogs |
| `purple` | `#A855F7` | Primary, music, Start/Next round |
| `purple-light` | `#C4B5FD` / `#E9D5FF` | Purple headings, text on purple tint |
| `blue` | `#38BDF8` | Stage 1, judging, audio dot, cloud backup |
| `blue-light` | `#7DD3FC` / `#BAE6FD` | Blue headings / text |
| `pink` | `#F472B6` | Stage 2, lyrics, confirm, lyrics dot, Exit game |
| `pink-light` | `#F9A8D4` / `#FBCFE8` / `#FCE7F3` | Pink headings / text |
| `gold` | `#FBBF24` / `#FDE68A` | Leader, crown, "music stopped", cloud warnings |
| `green` | `#22C55E` | "Playing" / "Backed up" status dot |
| `text` | `#F5F3FF` | Body text |
| `text-soft` | `#D8CFF5` | Secondary text |
| `muted` | `#B8AEDB` | Helper text (passes 4.5:1 on bg) |
| `dim` | `#8E82B8` | Past/hidden lyric lines, ranks |

**Background:** `bg` plus 2–3 large radial "spotlight" ellipses in purple, blue and pink at 20–32% opacity (top corners and bottom center), like stage lighting.

**Glow:** `box-shadow: 0 0 20–40px rgba(color,.5–.8)` on primary buttons, active selections, the record and avatars. `text-shadow: 0 0 18–24px` on display headings.

### Typography
- **Display / headings / numbers:** *Audiowide*, weight 400.
- **Body / UI:** *Outfit* 400–800.
- Both are bundled locally via `@fontsource` (no network at runtime).
- Sizes at 1600×900: hero 76px · song title 56px · screen titles 34–40px · card titles 22–24px · body/buttons 18–22px · helper 15–17px. **Never below 15px.**

### Components
- **Buttons:** min height 44px (dock and control buttons 54–60px, primary CTAs 66–76px), radius 12–16px, labels 18–22px bold. Primary = solid fill + glow; secondary = 1px tinted border on transparent; icon-only = 56×56 with `aria-label`.
- **Pills:** radius 999px, 1px colored border, tinted fill, 18px bold uppercase for stage labels.
- **Cards:** radius 24px, 1px border in the section's color at ~35–45% opacity.
- **Dialogs** (Exit game, Cloud backup, Edit song list): centered card with a 2px colored border and glow over a blurred dark backdrop; Esc closes; they block the game's shortcuts while open.
- **Selection groups** (player picker, points, manual song pick): real radio semantics (`role="radiogroup"` / `aria-checked`). Selected = 2px colored border + tinted fill + glow.
- **Waveform:** vertical bars with rounded tops in the theme colors (animated while audio plays; static when paused or stopped).
- **Icons:** inline stroke SVG (`src/components/Icon.tsx`, 2–2.2px stroke, round caps). **No emoji.**

### Accessibility
- Text contrast is at least 4.5:1, and colors that carry meaning also differ in lightness.
- Use real `<button>`, `<input>` + `<label>` and `<select>` elements, with `aria-label` on icon-only buttons and `aria-hidden` on decorative SVGs.
- Visible focus rings. Animations respect `prefers-reduced-motion`.

---

## 7. Data model

```ts
type SongAudio = { blobKey: string; fileName: string; mime: string; durationSec: number };

type Song = {
  id: string;             // "01".."20" for the defaults, "song-…" for added songs; shown number = list position
  title: string;          // editable by the host
  audio?: SongAudio;      // karaoke track (no singing); file itself lives in IndexedDB under blobKey
  vocal?: SongAudio;      // optional vocal version (with singing), played in Stage 2 while the lyrics show
  vocalOffsetSec?: number; // seconds the karaoke track runs ahead of the vocal version
  clipStartSec: number;   // "Start at": where playback starts; default 0
  lyrics: string[];       // host-provided, one entry per line; [] if none
  lyricTimes?: number[];  // start second of each line, from timed (LRC) lyrics; same length as lyrics
};

type Player = { id: string; name: string; colorIndex: 0 | 1 | 2; score: number;
                guessed: number; sung: number };

type RoundStage = 'guessing' | 'revealed' | 'singing' | 'ended';

type Round = {
  number: number;           // 1..20
  songId: string;
  stage: RoundStage;
  selectedPlayerId?: string; // Stage 1 pick before confirming
  singerId?: string;        // set on confirm
  pendingPoints: number;    // chosen in the judge panel
  pointsAwarded: number;    // reverted on restart
  lyrics: { panelVisible: boolean; currentLine: number; hiddenLines: number[] };
  music: { status: 'playing' | 'paused' | 'stopped'; cue: number }; // cue++ = restart from the start point
};

type GameState = {
  phase: 'setup' | 'playing' | 'finished';
  selectionMode: 'random' | 'manual';
  manualSongId?: string;    // manual mode: the first song picked on the dashboard
  players: Player[];
  songs: Song[];
  playedSongIds: string[];
  history: string[];        // revealed songs in order, for Previous Song
  round?: Round;
};
```

**Persistence:**
- `GameState` (minus audio blobs) is saved to `localStorage` (`gtss.state.v1`) after every change. On load it is normalized: the host's song list is kept as saved (the default list is used only when none is saved), played/history entries for missing songs are dropped, and music starts stopped.
- Audio files live in **IndexedDB** (db `gtss-audio`, store `files`), keyed by `blobKey` (`song-{id}-{timestamp}`).
- The optional cloud copy is described in section 4.6. A restore goes through the `LOAD_STATE` action with a normalized state.

---

## 8. Technical approach

- **Stack:** React 19 + Vite + TypeScript (`tsc --noEmit` in the build), plain CSS with the tokens above as CSS variables, Vitest for unit tests, `@supabase/supabase-js` for the optional backup. Static build with no backend of our own, deployable to Vercel or run locally.
- **Scripts:** `npm run dev`, `npm run build`, `npm run preview`, `npm test`.
- **Audio:** one HTML5 `<audio>` element (`src/audio/AudioController.tsx`) driven by `music.status` and `cue`:
  - It seeks to the start point on each new cue and plays the song to its end (stopping there), and exposes the track's `duration`.
  - It exposes `elapsed` and `missingFile`.
  - It drives timed lyrics (`SET_LINE`) during singing.
  - It reloads a song's file when it arrives later (e.g. downloaded from the cloud).
- **State:** a single pure `useReducer` reducer (`src/app/reducer.ts`). Every host control is one action. Randomness is passed in (`rand`) so the reducer stays testable. UI-only state (which overlay is open) lives in `UiContext` and isn't persisted.
- **Routing:** the screen is derived from state (`phase` + `round.stage`), not URLs. The Host control panel and mid-round scoreboard are overlays.
- **No network needed at runtime** except for the optional cloud backup.

### Structure
```
src/
  app/        reducer + selectors, types, persistence (localStorage, IndexedDB audioStore),
              format (time, lyrics, LRC parsing), shortcuts, Game/Ui contexts, tests
  audio/      AudioController
  cloud/      Supabase client + backup helpers, CloudContext (sync), CloudButton (dialog), tests
  screens/    MainDashboard, GuessSong, SingChallenge, HostPanel, Scoreboard
  components/ Stage, ScreenHeader, ExitGame, SongListEditor, ImportAudio, LyricsTimer, MusicDock, MusicPill, LyricsKaraoke, Waveform,
              WaveStrip, PlayerAvatar, Icon
  data/songs.ts   the 21 default titles (no lyrics), the starting list, and the first 20-song list for upgrades
  styles/     tokens.css (colors, fonts, glows), screens.css (shared pieces)
```

---

## 9. Acceptance checklist

- [x] Host can add and remove players before starting. Start is disabled with fewer than 1 player.
- [x] All songs are listed with titles hidden until the host shows them. Audio and lyrics indicators reflect the uploads.
- [x] The host can add, rename and delete songs; edits persist across a reload.
- [x] Importing many audio files at once matches them to the right songs by file name.
- [x] Audio upload + start point + lyrics (plain or timed) persist across a page reload, offline.
- [x] With a vocal version, Stage 2 plays the vocals while the lyrics show and switches to the karaoke track at the same point on Hide lyrics; the two tracks stay in sync.
- [x] Random mode never repeats a song until all 20 are played. Reset collection clears this.
- [x] Manual mode only offers unplayed songs.
- [x] All 8 music controls behave as in section 4.3.
- [x] The title is never visible to the room during Stage 1.
- [x] Confirm reveals the title and lyrics, and records the guesser.
- [x] All lyrics controls behave as in section 4.3. A hidden line shows as word blanks, and the music is silent until the next shown line.
- [x] Time lyrics: tapping along records each line's start; the result is saved as timed lyrics.
- [x] Timed lyrics follow the music while it plays and hold when it stops.
- [x] The music can be stopped and resumed during singing, and the status pill updates.
- [x] Preset and custom points award correctly. The +/− adjustments work.
- [x] Restart round reverts that round's results and returns to Stage 1 on the same song.
- [x] The leader is highlighted. The winner screen (with co-winners on a tie) appears at game end or after 20 songs.
- [x] Exit game returns to the dashboard after a confirmation.
- [x] Cloud backup: sign-in link, automatic backup, offline catch-up, restore on a new laptop, keep-which choice.
- [x] Text is readable on a TV from across a room at 1366×768 through 1920×1080.
- [x] No lyrics are bundled anywhere in the codebase.

---

## 10. Decisions made with the host

1. **Control grid placement:** the Music/Lyrics/Game controls live in the Host control panel; the dashboard has a Song library button that opens it.
2. **Song length in Stage 1:** the whole song plays from its start point (the 30-second clip was removed at the host's request).
3. **Current-line advance:** manual by default; timed (`.lrc`) lyrics follow the music.
4. **Ties at game end:** co-winners side by side.
5. **Point presets:** +1 only, plus the custom points box.
6. **Players and titles:** the host can add, rename and delete songs; titles are hidden on the dashboard unless the host shows them. Players can only be added before the game starts.
7. **Tech stack:** React + Vite (static, offline-first), deployable to Vercel.
8. **Exit button:** on every in-game screen.
9. **Cloud backup:** Supabase, with email sign-in; it backs up players, scores, song settings, lyrics and audio.

Open: whether blank rows in pasted lyrics should become stanza breaks (they're currently ignored).

---

## Appendix: sample data used in the design (not real data)

- Players: Bea, Joey, Mika, Paolo, Tin, Carlo.
- Scores on the scoreboard mock: Bea 34, Joey 28, Mika 21, Paolo 17, Tin 12, Carlo 8.
- Lyric lines in the Singing mock are placeholders ("Lyric line N from the uploaded lyrics").
