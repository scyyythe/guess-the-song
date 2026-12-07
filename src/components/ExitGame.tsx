import { useState } from 'react';
import { useDispatch } from '../app/GameContext';
import { useUi } from '../app/UiContext';
import { Icon } from './Icon';
import './ExitGame.css';

/** Header button that leaves the game for the dashboard, after a confirmation. */
export function ExitGame() {
  const dispatch = useDispatch();
  const { setOverlay } = useUi();
  const [asking, setAsking] = useState(false);

  return (
    <>
      <button type="button" className="exit-btn" onClick={() => setAsking(true)}>
        <Icon name="close" size={18} />
        Exit game
      </button>
      {asking && (
        <div
          className="exit-backdrop"
          data-blocks-shortcuts
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setAsking(false);
            }
          }}
        >
          <div className="exit-dialog" role="alertdialog" aria-modal="true" aria-labelledby="exit-title" aria-describedby="exit-desc">
            <h2 id="exit-title" className="exit-title">
              Exit this game?
            </h2>
            <p id="exit-desc" className="exit-desc">
              You'll go back to the dashboard. Players and uploaded songs are kept; scores and played songs are cleared.
            </p>
            <div className="exit-actions">
              <button type="button" className="ghost exit-keep" autoFocus onClick={() => setAsking(false)}>
                Keep playing
              </button>
              <button
                type="button"
                className="cta cta--pink exit-confirm"
                onClick={() => {
                  setOverlay('none');
                  dispatch({ type: 'EXIT_GAME' });
                }}
              >
                <Icon name="close" size={20} />
                Exit to dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
