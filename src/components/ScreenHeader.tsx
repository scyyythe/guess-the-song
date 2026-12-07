import type { ReactNode } from 'react';
import { ExitGame } from './ExitGame';
import { Icon } from './Icon';

/** Stage-screen header: stage pill + round label on the left, extra content on the right. */
export function ScreenHeader({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <header className="screen-header">
      <div className="screen-header-left">{left}</div>
      <div className="screen-header-right">
        {right ?? <GameTitle />}
        <ExitGame />
      </div>
    </header>
  );
}

export function GameTitle() {
  return (
    <span className="game-title">
      <Icon name="mic" size={26} />
      Guess the Song <span className="game-title-amp">&amp;</span> Sing It
    </span>
  );
}

export function RoundLabel({ children }: { children: ReactNode }) {
  return <span className="round-label">{children}</span>;
}
