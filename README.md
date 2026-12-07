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
   clip start (for example `1:05`) and paste the lyrics you have the rights to use,
   one line per row. Then press **Save song**.
3. Files are stored in this browser (IndexedDB), so use the same browser on the
   same laptop at the party. The app ships with song titles only: no audio or lyrics.

## Host keyboard shortcuts

| Key | Action |
|---|---|
| Space | Play / pause the music |
| 1 – 9 | Select the player who guessed |
| C | Confirm correct answer |
| G | Start singing |
| ↓ / → and ↑ / ← | Next / previous lyric line |
| H, Shift + H | Hide next line, hide remaining lyrics |
| L | Show / hide lyrics |
| A | Reveal all lyrics |
| S | Scoreboard |
| K | All controls (host panel) |
| Esc | Back to stage |
