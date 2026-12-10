import type { Point, Show } from "./model";
import { computeStepsToFive } from "./export-data/dotbook";
import { legsOf, waypointsOf } from "./checkpoints";

export type StrideZone = "ok" | "warn" | "bad";

/** Batas "aman": N-to-5 >= ini = hijau; antara minStepsToFive dan ini = kuning; di bawah minStepsToFive = merah (D10, D43). */
export const COMFORT_STEPS_TO_FIVE = 8;

export function strideZone(stepsToFive: number, minStepsToFive: number): StrideZone {
  if (stepsToFive < minStepsToFive) return "bad";
  if (stepsToFive < COMFORT_STEPS_TO_FIVE) return "warn";
  return "ok";
}

export interface StrideSegment {
  performerId: string;
  from: Point;
  to: Point;
  stepsToFive: number;
  zone: StrideZone;
}

/** Segmen transisi dari set sebelumnya ke set `setIndex` (N-to-5 memakai durasi set asal, D16); performer diam dilewati. Set pertama: kosong. */
export function strideSegments(show: Show, setIndex: number): StrideSegment[] {
  if (setIndex <= 0 || setIndex >= show.sets.length) return [];
  const prev = show.sets[setIndex - 1];
  const cur = show.sets[setIndex];
  const out: StrideSegment[] = [];
  for (const [id, to] of Object.entries(cur.positions)) {
    const from = prev.positions[id];
    if (!from) continue;
    for (const leg of legsOf(waypointsOf(from, to, prev.durationCounts, prev.checkpoints?.[id]))) {
      const n = computeStepsToFive(leg.from, leg.to, leg.counts);
      if (n === null) continue;
      out.push({ performerId: id, from: leg.from, to: leg.to, stepsToFive: n, zone: strideZone(n, show.validation.minStepsToFive) });
    }
  }
  return out;
}
