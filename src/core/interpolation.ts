import type { DrillSet, Point, Positions } from "./model";

export function lerpPoint(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Interpolasi linear posisi semua performer. t di-clamp ke [0,1]. Performer yang hanya ada di satu sisi tetap di tempatnya. */
export function interpolatePositions(from: Positions, to: Positions, t: number): Positions {
  const k = Math.min(1, Math.max(0, t));
  const out: Positions = {};
  for (const id of new Set([...Object.keys(from), ...Object.keys(to)])) {
    const a = from[id];
    const b = to[id];
    out[id] = a && b ? lerpPoint(a, b, k) : { ...(a ?? b)! };
  }
  return out;
}

/**
 * Posisi pada count absolut. Set i berlaku dari startCount sampai startCount+durationCounts,
 * lalu bergerak menuju set berikutnya (durationCounts = jumlah count untuk menuju set berikutnya).
 * Sebelum set pertama → posisi set pertama; setelah set terakhir → posisi set terakhir.
 */
export function positionsAtCount(sets: DrillSet[], count: number): Positions {
  if (sets.length === 0) return {};
  const sorted = [...sets].sort((a, b) => a.startCount - b.startCount);
  if (count <= sorted[0].startCount) return { ...sorted[0].positions };
  for (let i = 0; i < sorted.length - 1; i++) {
    const cur = sorted[i];
    const next = sorted[i + 1];
    if (count < next.startCount) {
      const span = next.startCount - cur.startCount;
      return interpolatePositions(cur.positions, next.positions, span > 0 ? (count - cur.startCount) / span : 1);
    }
  }
  return { ...sorted[sorted.length - 1].positions };
}
