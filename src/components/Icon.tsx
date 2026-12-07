/** Inline stroke icons (2.2px, round caps). Decorative by default. */
const PATHS = {
  mic: ['M9 2h6v12H9z', 'M5 10a7 7 0 0 0 14 0', 'M12 17v5', 'M8 22h8'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  plus: ['M12 5v14', 'M5 12h14'],
  shuffle: ['M16 3h5v5', 'M4 20L21 3', 'M21 16v5h-5', 'M15 15l6 6', 'M4 4l5 5'],
  list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
  restart: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5'],
  play: ['M7 4l13 8-13 8z'],
  check: ['M5 12l5 5L20 7'],
  alert: ['M12 3l10 18H2z', 'M12 10v4', 'M12 18h.01'],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, label }: { name: IconName; size?: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {name === 'mic' ? (
        <>
          <rect x="9" y="2" width="6" height="12" rx="3" />
          {PATHS.mic.slice(1).map((d) => (
            <path key={d} d={d} />
          ))}
        </>
      ) : (
        PATHS[name].map((d) => <path key={d} d={d} />)
      )}
    </svg>
  );
}
