import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/screens.css';
import { GameProvider } from './app/GameContext';
import { UiProvider } from './app/UiContext';
import { AudioController } from './audio/AudioController';
import { CloudProvider } from './cloud/CloudContext';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider>
      <CloudProvider>
        <UiProvider>
          <AudioController>
            <App />
          </AudioController>
        </UiProvider>
      </CloudProvider>
    </GameProvider>
  </StrictMode>,
);
