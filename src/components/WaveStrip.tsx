const BARS = Array.from({ length: 120 }, (_, i) =>
  4 + Math.round(Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.11)) * 18),
);

/** Decorative waveform along the bottom edge of a screen. */
export function WaveStrip() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 22,
        display: 'flex',
        alignItems: 'flex-end',
        gap: 4,
        padding: '0 48px',
        opacity: 0.55,
        pointerEvents: 'none',
      }}
    >
      {BARS.map((h, i) => (
        <div key={i} style={{ flex: 1, height: h, borderRadius: '2px 2px 0 0', background: 'var(--purple)' }} />
      ))}
    </div>
  );
}
