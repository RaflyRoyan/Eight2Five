export interface RulerTick {
  /** Posisi dalam yard. */
  at: number;
  major: boolean;
}

/** Interval tick besar (yard) dan pembagi kecilnya; semua kelipatan step (0.625 yd) supaya tick jatuh di grid. */
const LADDER: Array<{ major: number; minor: number }> = [
  { major: 0.625, minor: 0.625 },
  { major: 1.25, minor: 0.625 },
  { major: 2.5, minor: 0.625 },
  { major: 5, minor: 1.25 },
  { major: 10, minor: 2.5 },
  { major: 20, minor: 5 },
  { major: 50, minor: 10 },
  { major: 100, minor: 20 },
];
export const MIN_MAJOR_TICK_PX = 56;
const MIN_MINOR_TICK_PX = 5;

/** Tick penggaris untuk rentang [min,max] yard pada skala `pxPerYard`. Tick besar berjarak minimal ~56 px. */
export function rulerTicks(min: number, max: number, pxPerYard: number): { ticks: RulerTick[]; majorEvery: number } {
  const pick = LADDER.find((l) => l.major * pxPerYard >= MIN_MAJOR_TICK_PX) ?? LADDER[LADDER.length - 1];
  const minor = pick.minor * pxPerYard >= MIN_MINOR_TICK_PX ? pick.minor : pick.major;
  const out: RulerTick[] = [];
  if (!(max > min) || !(pxPerYard > 0)) return { ticks: out, majorEvery: pick.major };
  const first = Math.ceil(min / minor - 1e-9);
  for (let i = first; i * minor <= max + 1e-9; i++) {
    const at = i * minor || 0;
    const r = at / pick.major;
    out.push({ at, major: Math.abs(r - Math.round(r)) < 1e-6 });
  }
  return { ticks: out, majorEvery: pick.major };
}

/** Label angka tanpa nol berlebih: 12.5 → "12.5", 10 → "10", 0.625 → "0.63". */
export const rulerLabel = (v: number): string => String(Number(v.toFixed(2)));
