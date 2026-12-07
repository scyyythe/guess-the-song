import { describe, expect, it } from 'vitest';
import { createDefaultSongs } from '../data/songs';
import { cleanFileName, matchFiles, suggestTitle } from './importMatch';

// File names as karaoke downloads usually come (artist and title order varies).
const FILES = [
  'Alicia Keys - No One (Karaoke Version).mp3',
  'Bonnie Tyler - Total Eclipse Of The Heart (Karaoke Version).mp3',
  'CHICKSILOG - KAMIKAZEE (karaoke version).mp3',
  'Green Day - Boulevard Of Broken Dreams (Karaoke Version).mp3',
  'HARANA - Parokya Ni Edgar (HD Karaoke).mp3',
  'Heart - Alone (Karaoke Version).mp3',
  'I WANT IT THAT WAY - Backstreet Boys (HD Karaoke).mp3',
  'Katy Perry ft. Snoop Dogg - California Gurls (Karaoke Version).mp3',
  "Leona Lewis - Bleeding Love (Valentine's Day Karaoke).mp3",
  'Maroon 5 - Sugar (Karaoke Version).mp3',
  'Natalie Imbruglia - Torn (Karaoke Version).mp3',
  'Neil Diamond - Sweet Caroline (Karaoke Version).mp3',
  'NOBITA - Ikaw Lang (Karaoke Version).mp3',
  'Oasis - Wonderwall (Karaoke Version).mp3',
  'Rivermaya - 214 (Karaoke Version).mp3',
  'Stephen Sanchez - Until I Found You (Karaoke Version).mp3',
  'SunKissed Lola - PASILYO (Karaoke Version).mp3',
  'The Weeknd - Blinding Lights (Karaoke Version).mp3',
  'TJ Monterde - Kung Siya Man (Karaoke Version).mp3',
];

describe('matching audio files to songs', () => {
  it('matches every file to the right default song', () => {
    const songs = createDefaultSongs();
    const ids = matchFiles(FILES, songs);
    const titles = ids.map((id) => songs.find((s) => s.id === id)?.title ?? null);
    expect(titles).toEqual([
      'No one',
      'Total Eclipse of the Heart',
      'Chiksilog',
      'Boulevard Of Broken Dreams',
      'Harana',
      'Alone',
      'I Want It That Way',
      'California Gurls',
      'Bleeding Love',
      'Sugar',
      'Torn',
      'Sweet Caroline',
      'Ikaw Lang',
      'Wonderwall',
      '214',
      'Until I Found You',
      'Pasilyo',
      'Blinding Lights',
      'Kung Siya Man',
    ]);
  });

  it('leaves unknown files unmatched and gives each song at most one file', () => {
    const songs = createDefaultSongs();
    expect(matchFiles(['Random Band - Something Else.mp3'], songs)).toEqual([null]);
    const twice = matchFiles(['Oasis - Wonderwall.mp3', 'Wonderwall (live).mp3'], songs);
    expect(twice.filter(Boolean)).toHaveLength(1);
  });

  it('cleans names and suggests titles', () => {
    expect(cleanFileName('Heart - Alone (Karaoke Version).mp3')).toBe('Heart - Alone');
    expect(suggestTitle('Heart - Alone (Karaoke Version).mp3')).toBe('Alone');
    expect(suggestTitle('my_song.wav')).toBe('my song');
  });
});
