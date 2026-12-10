import type { PositionAt } from "../contracts";
import type { DrillSet, Positions, Show } from "../model";
import { pointAtWaypoints, waypointsOf } from "../checkpoints";
import { linearPath, type PathResolver } from "./pathStrategy";

const sortedCache = new WeakMap<DrillSet[], DrillSet[]>();

/** Set diurut menurut startCount (stabil), di-cache per array `show.sets` (immutable per snapshot). */
export function sortedSets(show: Pick<Show, "sets">): DrillSet[] {
  let s = sortedCache.get(show.sets);
  if (!s) {
    s = [...show.sets].sort((a, b) => a.startCount - b.startCount);
    sortedCache.set(show.sets, s);
  }
  return s;
}

/**
 * Count terakhir pertunjukan: startCount set terakhir + durationCounts-nya (set terakhir tidak punya
 * transisi keluar; durasinya dianggap hold di posisinya). Tanpa set = 0.
 */
export function showEndCount(show: Pick<Show, "sets">): number {
  const s = sortedSets(show);
  if (s.length === 0) return 0;
  const last = s[s.length - 1];
  return last.startCount + Math.max(0, last.durationCounts);
}

const copyPositions = (p: Positions): Positions => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { x: v.x, y: v.y }]));

/**
 * Bangun PositionAt dengan resolver strategi jalur per performer (default semua linear).
 *
 * Aturan (D15/D16): set i bergerak menuju set i+1 selama [startCount_i, startCount_i + durationCounts_i];
 * durationCounts set asal = lama transisi. Sesudah itu performer menetap (hold) di posisi set i+1 sampai
 * startCount_{i+1}. Dua set dengan posisi identik = hold (interpolasi menghasilkan titik yang sama).
 * Count sebelum set pertama / sesudah set terakhir di-clamp ke posisi set tersebut. Count NaN dianggap 0.
 * Performer yang hanya ada di satu sisi transisi tetap diam di tempatnya.
 */
export function createPositionAt(resolver?: PathResolver): PositionAt {
  return (show: Show, rawCount: number): Positions => {
    const sets = sortedSets(show);
    if (sets.length === 0) return {};
    const count = Number.isFinite(rawCount) ? rawCount : 0;
    if (count <= sets[0].startCount) return copyPositions(sets[0].positions);

    // set terakhir dengan startCount <= count
    let lo = 0;
    let hi = sets.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (sets[mid].startCount <= count) lo = mid;
      else hi = mid - 1;
    }
    if (lo === sets.length - 1) return copyPositions(sets[lo].positions);

    const from = sets[lo];
    const to = sets[lo + 1];
    const t = from.durationCounts > 0 ? Math.min(1, Math.max(0, (count - from.startCount) / from.durationCounts)) : 1;
    const out: Positions = {};
    for (const id of new Set([...Object.keys(from.positions), ...Object.keys(to.positions)])) {
      const a = from.positions[id];
      const b = to.positions[id];
      if (!a || !b) {
        const only = (a ?? b)!;
        out[id] = { x: only.x, y: only.y };
        continue;
      }
      const base = { show, performerId: id, from, to, fromIndex: lo };
      const strategy = resolver?.(base);
      const cps = from.checkpoints?.[id];
      if (!strategy && cps && cps.length > 0 && from.durationCounts > 0) {
        out[id] = pointAtWaypoints(waypointsOf(a, b, from.durationCounts, cps), count - from.startCount);
        continue;
      }
      out[id] = (strategy ?? linearPath).pointAt(a, b, t, { ...base, count });
    }
    return out;
  };
}

/** PositionAt default (semua jalur linear). */
export const positionAt: PositionAt = createPositionAt();
