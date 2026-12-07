import './Waveform.css';

const COUNT = 64;
const BARS = Array.from({ length: COUNT }, (_, i) => {
  const t = i / (COUNT - 1);
  const h = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.17) + 0.35 * Math.sin(i * 1.7));
  // purple → blue → pink
  const color = t < 0.5 ? mix('#a855f7', '#38bdf8', t * 2) : mix('#38bdf8', '#f472b6', (t - 0.5) * 2);
  return { h: Math.min(1, h), color, delay: (i % 7) * 0.09 };
});

function mix(a: string, b: string, t: number) {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t));
  return `rgb(${c.join(',')})`;
}

/** Big multi-color waveform. Bars move while `playing`, otherwise they rest. */
export function Waveform({ playing, height = 120 }: { playing: boolean; height?: number }) {
  return (
    <div className={`waveform${playing ? ' is-playing' : ''}`} style={{ height }} aria-hidden="true">
      {BARS.map((b, i) => (
        <span
          key={i}
          className="waveform-bar"
          style={{ height: `${Math.round(b.h * 100)}%`, background: b.color, animationDelay: `${b.delay}s` }}
        />
      ))}
    </div>
  );
}
