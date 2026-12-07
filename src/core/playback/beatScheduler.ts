import type { TempoGrid } from "../tempo";

export interface ScheduledBeat {
  /** Count bulat (0-based internal) tempat ketukan jatuh. */
  count: number;
  /** Detik musik sejak count 0. */
  seconds: number;
  /** Ketukan 1 setiap birama menurut time signature. */
  accent: boolean;
  bar: number;
  beat: number;
}

const EPS = 1e-9;
const MAX_BEATS = 100_000;

/** Indeks ketukan pertama yang jatuh pada atau setelah `seconds` (>= 0). */
export function firstBeatAtOrAfter(grid: TempoGrid, seconds: number): number {
  return Math.max(0, Math.ceil(grid.secondsToCount(seconds) - EPS));
}

function beatAt(grid: TempoGrid, n: number): ScheduledBeat {
  const bb = grid.barBeatAt(n);
  return { count: n, seconds: grid.countToSeconds(n), accent: bb.beat === 1, bar: bb.bar, beat: bb.beat };
}

/** Semua ketukan dengan from <= detik < to (detik musik, sebelum faktor kecepatan). Murni. */
export function beatsInRange(grid: TempoGrid, fromSeconds: number, toSeconds: number): ScheduledBeat[] {
  const out: ScheduledBeat[] = [];
  for (let n = firstBeatAtOrAfter(grid, fromSeconds); out.length < MAX_BEATS; n++) {
    const b = beatAt(grid, n);
    if (b.seconds >= toSeconds - EPS) break;
    out.push(b);
  }
  return out;
}

/**
 * Penjadwal bertahap untuk lookahead: tiap `collect(horizon)` mengembalikan ketukan baru yang belum
 * pernah dikembalikan dan jatuh sebelum `horizon` (detik musik). Indeks ketukan hanya maju, jadi tidak
 * ada ketukan ganda walau jendela tumpang tindih. Panggil `reset` saat seek/ubah kecepatan/loop-wrap.
 */
export class BeatScheduler {
  private next = 0;
  constructor(private grid: TempoGrid) {}

  setGrid(grid: TempoGrid): void {
    this.grid = grid;
  }

  reset(fromSeconds: number): void {
    this.next = firstBeatAtOrAfter(this.grid, fromSeconds);
  }

  collect(horizonSeconds: number): ScheduledBeat[] {
    const out: ScheduledBeat[] = [];
    while (out.length < MAX_BEATS) {
      const b = beatAt(this.grid, this.next);
      if (b.seconds >= horizonSeconds - EPS) break;
      out.push(b);
      this.next++;
    }
    return out;
  }
}
