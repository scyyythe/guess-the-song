import { useEffect } from 'react';
import { useGame } from './app/GameContext';
import { useUi } from './app/UiContext';
import { useHostShortcuts } from './app/shortcuts';
import { Stage } from './components/Stage';
import { GuessSong } from './screens/GuessSong';
import { HostPanel } from './screens/HostPanel';
import { MainDashboard } from './screens/MainDashboard';
import { Scoreboard } from './screens/Scoreboard';
import { SingChallenge } from './screens/SingChallenge';

/** The screen is derived from state (phase + round stage), not from the URL. */
export function App() {
  const state = useGame();
  const { overlay, setOverlay } = useUi();
  useHostShortcuts();

  // A scoreboard opened mid-round closes once the game moves on.
  const stageKey = `${state.phase}:${state.round?.number}:${state.round?.songId}:${state.round?.stage}`;
  useEffect(() => {
    setOverlay((o) => (o === 'scoreboard' ? 'none' : o));
  }, [stageKey, setOverlay]);

  let screen;
  if (state.phase === 'setup' || !state.round) screen = <MainDashboard />;
  else if (state.phase === 'finished') screen = <Scoreboard />;
  else if (state.round.stage === 'guessing') screen = <GuessSong />;
  else if (state.round.stage === 'ended') screen = <Scoreboard />;
  else screen = <SingChallenge />;

  const onScoreboard = state.phase === 'finished' || state.round?.stage === 'ended';

  return (
    <Stage>
      <div inert={overlay !== 'none'} style={{ display: 'contents' }}>
        {screen}
      </div>
      {overlay === 'scoreboard' && !onScoreboard && state.phase !== 'setup' && <Scoreboard asOverlay />}
      {overlay === 'panel' && <HostPanel />}
    </Stage>
  );
}
