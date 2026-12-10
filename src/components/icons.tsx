import type { ReactNode } from "react";

/** Ikon SVG inline (24x24, stroke mengikuti currentColor). Tanpa dependensi ikon. */
const PATHS = {
  select: <path d="M6 3.5l12 7.2-5.2 1.4L10.6 17.5z" />,
  add: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  line: (
    <>
      <path d="M6 18L18 6" />
      <circle cx="5.5" cy="18.5" r="1.6" />
      <circle cx="18.5" cy="5.5" r="1.6" />
    </>
  ),
  arc: <path d="M4 17a8.5 8.5 0 0 1 16 0" />,
  circle: <circle cx="12" cy="12" r="8" />,
  block: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="1.5" />
      <path d="M9.3 5v14M14.7 5v14M4 9.7h16M4 14.3h16" />
    </>
  ),
  bezier: <path d="M4 18C7 3 15 21 20 6" />,
  freehand: <path d="M4 15c2.5-6 4.5 2 7.5-2.5S16 7 20 9" />,
  spiral: <path d="M12 12m0 0a1.5 1.5 0 0 1 3 0a3.5 3.5 0 0 1-7 0a5.5 5.5 0 0 1 11 0a7.5 7.5 0 0 1-15 0" />,
  polygon: <path d="M12 3.5l8 5.8-3 9.4H7l-3-9.4z" />,
  addMany: (
    <>
      <circle cx="7" cy="8" r="2.4" />
      <circle cx="15" cy="8" r="2.4" />
      <circle cx="7" cy="16" r="2.4" />
      <path d="M17.5 14v6M14.5 17h6" />
    </>
  ),
  checkpoint: <path d="M6 21V4M6 5h11l-2.5 3.5L17 12H6" />,
  ruler: <path d="M3.5 16.5l13-13 4 4-13 13zM7 13l2 2M10 10l2 2M13 7l2 2" />,
  sketch: <path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19zM14 7l3 3" />,
  grid: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="1.5" />
      <path d="M4 12h16M12 4v16" />
    </>
  ),
  play: <path d="M8 5.5l11 6.5-11 6.5z" fill="currentColor" />,
  pause: (
    <>
      <rect x="6.5" y="5" width="3.8" height="14" rx="1" fill="currentColor" />
      <rect x="13.7" y="5" width="3.8" height="14" rx="1" fill="currentColor" />
    </>
  ),
  stop: <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" />,
  loop: <path d="M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-1" />,
  metronome: (
    <>
      <path d="M9 3.5h6l3.2 17H5.8z" />
      <path d="M12 16.5L15.5 7" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-[18px] w-[18px]" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
