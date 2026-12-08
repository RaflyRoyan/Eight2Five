import type { Point, Positions, Sketch, SketchKind } from "./model";
import { arcPoint, clonePositions, presentIds, spreadAlongPolyline } from "./shapes/geometry";

const MIN_LEN = 1e-6;

export function makeSketch(kind: SketchKind, points: Point[], id: string): Sketch | null {
  const pts = points.map((p) => ({ x: p.x, y: p.y }));
  if (pts.length < 2) return null;
  if (kind === "line" || kind === "circle") {
    const [a, b] = [pts[0], pts[pts.length - 1]];
    if (Math.hypot(b.x - a.x, b.y - a.y) < MIN_LEN) return null;
    return { id, kind, points: [a, b] };
  }
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return len < MIN_LEN ? null : { id, kind, points: pts };
}

const CIRCLE_SEGMENTS = 96;

/** Titik gambar sketsa (untuk digambar): lingkaran dipecah jadi poligon rapat dan ditutup. */
export function sketchOutline(s: Sketch): Point[] {
  if (s.kind !== "circle") return s.points;
  const [c, e] = s.points;
  const r = Math.hypot(e.x - c.x, e.y - c.y);
  const a0 = (Math.atan2(e.y - c.y, e.x - c.x) * 180) / Math.PI;
  const out: Point[] = [];
  for (let i = 0; i <= CIRCLE_SEGMENTS; i++) out.push(arcPoint(c, r, a0 + (360 * i) / CIRCLE_SEGMENTS));
  return out;
}

/** Sebar performer (urutan seleksi) merata sepanjang sketsa; lingkaran: tanpa titik ganda di awal/akhir. */
export function fillSketch(positions: Positions, ids: string[], s: Sketch): Positions {
  const list = presentIds(positions, ids);
  const out = clonePositions(positions);
  if (list.length === 0) return out;
  const pts =
    s.kind === "circle"
      ? spreadAlongPolyline(sketchOutline(s).slice(0, -1), list.length, true)
      : spreadAlongPolyline(s.points, list.length);
  if (pts.length < list.length) return out;
  list.forEach((id, i) => {
    out[id] = { x: pts[i].x, y: pts[i].y };
  });
  return out;
}

export function addSketchTo<T extends { sketches?: Sketch[] }>(set: T, sketch: Sketch): T {
  return { ...set, sketches: [...(set.sketches ?? []), sketch] };
}

export function removeSketchFrom<T extends { sketches?: Sketch[] }>(set: T, id: string): T {
  const next = (set.sketches ?? []).filter((s) => s.id !== id);
  const { sketches: _drop, ...rest } = set;
  return (next.length ? { ...rest, sketches: next } : rest) as T;
}
