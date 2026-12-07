import type { MusicStatus } from '../app/types';

export function MusicPill({ status }: { status: MusicStatus }) {
  return status === 'playing' ? (
    <span className="music-pill music-pill--on" role="status">
      <span className="status-dot status-dot--on" aria-hidden="true" />
      Music playing
    </span>
  ) : (
    <span className="music-pill music-pill--off" role="status">
      Music stopped · sing from memory!
    </span>
  );
}
