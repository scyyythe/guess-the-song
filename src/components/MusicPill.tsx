import type { MusicStatus } from '../app/types';

/** Music status for the room. With a vocal version, it also says which version is heard. */
export function MusicPill({ status, vocals, blank }: { status: MusicStatus; vocals?: boolean; blank?: boolean }) {
  if (status === 'playing' && blank) {
    return (
      <span className="music-pill music-pill--blank" role="status">
        <span className="status-dot status-dot--blank" aria-hidden="true" />
        Music silent · sing the blank!
      </span>
    );
  }
  return status === 'playing' ? (
    <span className="music-pill music-pill--on" role="status">
      <span className="status-dot status-dot--on" aria-hidden="true" />
      {vocals === undefined ? 'Music playing' : vocals ? 'Music playing · with vocals' : 'Music playing · karaoke'}
    </span>
  ) : (
    <span className="music-pill music-pill--off" role="status">
      Music stopped · sing from memory!
    </span>
  );
}
