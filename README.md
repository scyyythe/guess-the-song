# Guess the Song & Sing It

A party game for one host on a laptop connected to a TV. Players shout the
song title, then the winner sings it while the host hides the lyrics.
The full spec is in [CLAUDE.md](CLAUDE.md).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

For the party, build once and serve the static files (works offline after loading):

```bash
npm run build
npx serve dist
```

Tests: `npm test`

## Before the party

1. On the dashboard, open **Song library**.
2. For each song, choose it, drop in its audio file (MP3, M4A or WAV), set the
   start point if it shouldn't start at 0:00 (for example `0:05`) and paste the lyrics you have the rights to use,
   one line per row. Then press **Save song**.
   - To make the lyrics follow the music, press **Time lyrics**, then **Start**, and tap
     **Space** the moment each line starts to be sung (Backspace undoes a tap). Press **Check**
     to watch it, nudge every line earlier or later if needed, then **Use these timings** and
     **Save song**. Or attach a timed `.lrc` file you have the rights to use.
   - Optional: add a **Vocal version (with singing)** of the song. In Stage 2 the room hears the
     vocals while the lyrics are shown; **Hide lyrics** switches to the karaoke track at the same
     point so the singer is on their own. If the two files don't start at the same moment, set
     **Vocal sync (sec)**: how many seconds the karaoke track runs ahead of the vocal version. It saves as you type (no need to press Save song) and works even while the song plays.
3. Files are stored in this browser (IndexedDB), so use the same browser on the
   same laptop at the party. The app ships with song titles only: no audio or lyrics.

## Song list

Song titles are hidden on the dashboard (the room sees it); press **Show titles** to see them yourself.
**Edit songs** lets you rename a title, delete a song (with its audio) or add a new one. Upload audio and
lyrics for new songs in the **Song library**.

To add many songs' audio at once, open **Edit songs → Import audio files** and pick all the files
(MP3, M4A or WAV). Each file is matched to a song by its name, for example
`Heart - Alone (Karaoke Version).mp3` → Alone. Check the matches, change any that are wrong (or add a file
as a new song), then press **Import**. Songs play in full from 0:00; set a song's **Start at** in the Song library to skip a long intro.
Choose **Vocal versions (with singing)** at the top of the review to import vocal versions the same way.

## Cloud backup (optional, Supabase)

The game always runs from the laptop's browser and works offline. Signing in adds a cloud copy:
players, scores, the current round, song settings, lyrics (with timings) and the audio files.

- Click **Cloud backup** on the dashboard (or in the Host control panel), enter your email and open
  the sign-in link **on the same laptop**.
- Every change is backed up a couple of seconds later. Offline changes go up when the internet returns.
- On another laptop, sign in with the same email: an empty browser restores the backup (audio included)
  by itself. If both have a different game, you choose which one to keep.

Setup (already done for this project): the `host_games` table and the private `song-audio` bucket, both
locked so a host can only read and write their own data. The project URL and publishable key are in `.env`.
In the Supabase dashboard, under **Authentication → URL Configuration**, set the Site URL to where the game
runs (for example your Vercel address) and add `http://localhost:5173` and `http://localhost:4173` to the
Redirect URLs, or the sign-in link will open the wrong address.

## Host keyboard shortcuts

| Key | Action |
|---|---|
| Space | Play / pause the music |
| 1 – 9 | Select the player who guessed |
| C | Confirm correct answer |
| G | Start singing |
| ↓ / → and ↑ / ← | Next / previous lyric line |
| H, Shift + H | Hide next line, hide remaining lyrics |
| Shift + ← / Shift + → | Song back / forward 5 seconds (while singing) |
| L | Show / hide lyrics |
| A | Reveal all lyrics |
| S | Scoreboard |
| K | All controls (host panel) |
| Esc | Back to stage |
