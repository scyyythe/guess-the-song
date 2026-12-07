import { useGame } from './app/GameContext';
import { Stage } from './components/Stage';
import { MainDashboard } from './screens/MainDashboard';
import { ComingNext } from './screens/ComingNext';

/** The screen is derived from state, not from the URL. */
export function App() {
  const state = useGame();
  return <Stage>{state.phase === 'setup' ? <MainDashboard /> : <ComingNext />}</Stage>;
}
