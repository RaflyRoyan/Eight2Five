import { fieldKind, type FieldRef } from "../field";
import type { Point, Positions } from "../model";
import type { SnapOptions } from "../contracts";
import { GOAL_LINE_LEFT, YARDS_PER_STEP, hashYards } from "../field";

/** Jarak maksimum (yard) agar garis yard / hash "menarik" titik. Grid step selalu menarik. */
export const SNAP_THRESHOLD_YARDS = 1;
export const YARD_LINE_SPACING = 5;

export const DEFAULT_SNAP: SnapOptions = { stepGrid: false, yardLines: false, hash: false, hashStandard: "college" };

const snapTo = (v: number, step: number, origin = 0): number => origin + Math.round((v - origin) / step) * step;

/**
 * Snap satu titik. Urutan: grid step (8-to-5, 0.625 yd) dulu; lalu garis yard (x = 10 + 5k) dan hash
 * menimpa jika berada dalam `threshold`. Garis yard dan hash hanya untuk lapangan football.
 */
export function snapPoint(p: Point, opts: SnapOptions, fieldType: FieldRef = "football", threshold = SNAP_THRESHOLD_YARDS): Point {
  let { x, y } = p;
  if (opts.stepGrid) {
    x = snapTo(x, YARDS_PER_STEP);
    y = snapTo(y, YARDS_PER_STEP);
  }
  if (fieldKind(fieldType) === "football") {
    if (opts.yardLines) {
      const line = snapTo(p.x, YARD_LINE_SPACING, GOAL_LINE_LEFT);
      if (Math.abs(line - p.x) <= threshold) x = line;
    }
    if (opts.hash) {
      const { front, back } = hashYards(opts.hashStandard);
      const target = Math.abs(p.y - front) <= Math.abs(p.y - back) ? front : back;
      if (Math.abs(target - p.y) <= threshold) y = target;
    }
  }
  return { x, y };
}

/** Snap titik-titik milik `ids` saja; sisanya tidak berubah. Tidak memutasi masukan. */
export function snapPositions(positions: Positions, ids: string[], opts: SnapOptions, fieldType: FieldRef = "football", threshold = SNAP_THRESHOLD_YARDS): Positions {
  const out: Positions = {};
  for (const [id, p] of Object.entries(positions)) out[id] = { x: p.x, y: p.y };
  for (const id of ids) if (out[id]) out[id] = snapPoint(out[id], opts, fieldType, threshold);
  return out;
}

export const isSnapActive = (o: SnapOptions): boolean => o.stepGrid || o.yardLines || o.hash;
