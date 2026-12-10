import { SEEK_STEP, seekMusic } from '../audio/AudioController';
import { useEffect } from 'react';
import { useDispatch, useGame } from './GameContext';
import { useUi } from './UiContext';

export const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: 'Space', action: 'Play / pause the music' },
  { keys: '1 – 9', action: 'Select the player who guessed' },
  { keys: 'C', action: 'Confirm correct answer' },
  { keys: 'G', action: 'Start singing' },
  { keys: '↓ / →', action: 'Next lyric line' },
  { keys: '↑ / ←', action: 'Previous lyric line' },
  { keys: 'H', action: 'Hide next line' },
  { keys: 'Shift + H', action: 'Hide remaining lyrics' },
  { keys: 'Shift + ←', action: 'Song back 5 seconds (singing)' },
  { keys: 'Shift + →', action: 'Song forward 5 seconds (singing)' },
  { keys: 'L', action: 'Show / hide lyrics' },
  { keys: 'A', action: 'Reveal all lyrics' },
  { keys: 'S', action: 'Scoreboard' },
  { keys: 'K', action: 'All controls (this panel)' },
  { keys: 'Esc', action: 'Back to stage' },
];

function isTyping(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

/** Global host keyboard shortcuts. Ignored while typing in a field. */
export function useHostShortcuts() {
  const state = useGame();
  const dispatch = useDispatch();
  const { overlay, setOverlay } = useUi();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('[data-blocks-shortcuts]')) return; // a confirmation is open
      const round = state.round;
      const playing = state.phase === 'playing' && round;
      const stage = round?.stage;
      const lyricsOn = playing && (stage === 'revealed' || stage === 'singing');
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      let handled = true;

      if (key === 'Escape') {
        if (overlay === 'none') handled = false;
        else setOverlay('none');
      } else if (key === 'k') {
        setOverlay(overlay === 'panel' ? 'none' : 'panel');
      } else if (key === 's' && state.phase === 'playing') {
        setOverlay(overlay === 'scoreboard' ? 'none' : 'scoreboard');
      } else if (key === ' ' && playing && stage !== 'ended') {
        const status = round.music.status;
        dispatch({ type: status === 'playing' ? 'PAUSE' : status === 'paused' ? 'RESUME' : 'PLAY' });
      } else if (/^[1-9]$/.test(key) && playing && stage === 'guessing') {
        const p = state.players[Number(key) - 1];
        if (p) dispatch({ type: 'SELECT_PLAYER', playerId: p.id });
      } else if (key === 'c' && playing && stage === 'guessing') {
        dispatch({ type: 'CONFIRM_ANSWER' });
      } else if (key === 'g' && playing && stage === 'revealed') {
        dispatch({ type: 'START_SINGING' });
      } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && e.shiftKey && playing && stage === 'singing') {
        seekMusic(key === 'ArrowLeft' ? -SEEK_STEP : SEEK_STEP);
      } else if ((key === 'ArrowDown' || key === 'ArrowRight') && lyricsOn) {
        dispatch({ type: 'NEXT_LINE' });
      } else if ((key === 'ArrowUp' || key === 'ArrowLeft') && lyricsOn) {
        dispatch({ type: 'PREV_LINE' });
      } else if (key === 'h' && lyricsOn) {
        dispatch({ type: e.shiftKey ? 'HIDE_REMAINING' : 'HIDE_NEXT_LINE' });
      } else if (key === 'l' && lyricsOn) {
        dispatch({ type: round.lyrics.panelVisible ? 'HIDE_LYRICS' : 'SHOW_LYRICS' });
      } else if (key === 'a' && lyricsOn) {
        dispatch({ type: 'REVEAL_ALL' });
      } else {
        handled = false;
      }
      if (handled) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, dispatch, overlay, setOverlay]);
}
