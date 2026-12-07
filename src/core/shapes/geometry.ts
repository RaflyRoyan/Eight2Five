import type { Point, Positions } from "../model";

const EPS = 1e-9;
/** Jumlah segmen untuk meratakan kurva bezier menjadi polyline (cukup halus untuk panjang kurva). */
export const FLATTEN_SEGMENTS = 2000;

export const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export function polylineLength(pts: Point[]): number {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]);
  return l;
}

/** Titik pada jarak `s` (yard) sepanjang polyline. `cum` = panjang kumulatif tiap titik. */
function pointAt(pts: Point[], cum: number[], s: number): Point {
  if (s <= 0) return { ...pts[0] };
  const total = cum[cum.length - 1];
  if (s >= total) return { ...pts[pts.length - 1] };
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= s) lo = mid;
    else hi = mid;
  }
  const seg = cum[hi] - cum[lo];
  return seg < EPS ? { ...pts[lo] } : lerp(pts[lo], pts[hi], (s - cum[lo]) / seg);
}

/**
 * Sebar `n` titik merata menurut PANJANG kurva (D19).
 * Terbuka: titik pertama di awal, terakhir di ujung; n=1 → titik tengah kurva.
 * Tertutup: n titik berjarak L/n mulai dari titik awal (tanpa titik ganda di ujung).
 * Mengembalikan [] jika n<=0 atau kurva tak punya panjang (< 1e-9).
 */
export function spreadAlongPolyline(pts: Point[], n: number, closed = false): Point[] {
  if (n <= 0 || pts.length < 2) return [];
  const path = closed ? [...pts, pts[0]] : pts;
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + dist(path[i - 1], path[i]));
  const total = cum[cum.length - 1];
  if (total < EPS) return [];
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    let s: number;
    if (closed) s = (i * total) / n;
    else if (n === 1) s = total / 2;
    else s = (i * total) / (n - 1);
    out.push(pointAt(path, cum, s));
  }
  return out;
}

export function quadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y };
}

export function cubicBezier(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

/** Ratakan bezier (3 titik = kuadratik, 4 titik = kubik) menjadi polyline. */
export function flattenBezier(points: Point[], segments = FLATTEN_SEGMENTS): Point[] {
  if (points.length !== 3 && points.length !== 4) return [];
  const out: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    out.push(points.length === 3 ? quadBezier(points[0], points[1], points[2], t) : cubicBezier(points[0], points[1], points[2], points[3], t));
  }
  return out;
}

/** Titik pada busur lingkaran. Sudut dalam derajat, berlawanan jarum jam (y ke atas di koordinat yard). */
export function arcPoint(center: Point, radius: number, angleDeg: number): Point {
  const a = (angleDeg * Math.PI) / 180;
  return { x: center.x + radius * Math.cos(a), y: center.y + radius * Math.sin(a) };
}

export const centroid = (pts: Point[]): Point => {
  if (pts.length === 0) return { x: 0, y: 0 };
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p.x;
    y += p.y;
  }
  return { x: x / pts.length, y: y / pts.length };
};

/** Salin peta posisi (titik juga disalin) agar masukan tidak pernah termutasi. */
export function clonePositions(positions: Positions): Positions {
  const out: Positions = {};
  for (const [id, p] of Object.entries(positions)) out[id] = { x: p.x, y: p.y };
  return out;
}

/** Id yang ada di `positions`, tanpa duplikat, urutan asli dipertahankan. */
export function presentIds(positions: Positions, ids: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (!seen.has(id) && Object.prototype.hasOwnProperty.call(positions, id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}
