import type { Player } from '../app/types';

const COLORS = ['var(--purple)', 'var(--blue)', 'var(--pink)'] as const;

export function PlayerAvatar({ player, size = 40 }: { player: Pick<Player, 'name' | 'colorIndex'>; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        flex: 'none',
        borderRadius: '50%',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize: Math.round(size * 0.45),
        background: COLORS[player.colorIndex],
        color: 'var(--bg)',
      }}
    >
      {player.name.charAt(0).toUpperCase()}
    </span>
  );
}
