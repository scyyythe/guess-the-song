import { useEffect, useState, type ReactNode } from 'react';
import './Stage.css';

export const STAGE_W = 1600;
export const STAGE_H = 900;

function fitScale() {
  return Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
}

/**
 * Lays every screen out on a fixed 1600×900 stage (the design frame) and
 * scales it to fit the window, so it reads the same at 1366×768 and 1920×1080.
 */
export function Stage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(fitScale);
  useEffect(() => {
    const onResize = () => setScale(fitScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return (
    <div className="stage-viewport">
      <div className="stage" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}
