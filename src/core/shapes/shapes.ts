import type { Point, Positions } from "../model";
import type { ShapeOperation } from "../contracts";
import { arcPoint, clonePositions, flattenBezier, presentIds, spreadAlongPolyline } from "./geometry";

/**
 * Alat bentuk. Semua fungsi murni: tidak memutasi masukan, mengembalikan peta posisi baru.
 * `ids` = urutan performer (urutan seleksi); id yang tidak ada di `positions` diabaikan.
 * Bentuk tanpa panjang (mis. garis dengan from==to) tidak mengubah apa pun.
 */

/** Tetapkan titik ke performer sesuai urutan. Jika jumlah titik kurang, sisanya tidak berubah. */
function assign(positions: Positions, ids: string[], pts: Point[]): Positions {
  const out = clonePositions(positions);
  const list = presentIds(positions, ids);
  if (pts.length < list.length) return out;
  list.forEach((id, i) => {
    out[id] = { x: pts[i].x, y: pts[i].y };
  });
  return out;
}

const count = (positions: Positions, ids: string[]) => presentIds(positions, ids).length;

export interface LineParams { ids: string[]; from: Point; to: Point }
export const lineShape: ShapeOperation<LineParams> = (positions, { ids, from, to }) =>
  assign(positions, ids, spreadAlongPolyline([from, to], count(positions, ids)));

export interface ArcParams {
  ids: string[];
  center: Point;
  radius: number;
  startAngleDeg: number;
  /** Sapuan sudut (derajat); positif = berlawanan jarum jam. Dibatasi |sweep| <= 360 (360 = hampir lingkaran terbuka). */
  sweepDeg: number;
}
export const arcShape: ShapeOperation<ArcParams> = (positions, { ids, center, radius, startAngleDeg, sweepDeg }) => {
  const n = count(positions, ids);
  const r = Math.abs(radius);
  const sweep = Math.max(-360, Math.min(360, sweepDeg));
  if (n === 0 || r < 1e-9 || Math.abs(sweep) < 1e-9) return clonePositions(positions);
  // Busur lingkaran: panjang busur sebanding sudut, jadi sebaran merata menurut panjang = merata menurut sudut.
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0.5 : i / (n - 1);
    pts.push(arcPoint(center, r, startAngleDeg + sweep * f));
  }
  return assign(positions, ids, pts);
};

export interface CircleParams { ids: string[]; center: Point; radius: number; startAngleDeg?: number }
export const circleShape: ShapeOperation<CircleParams> = (positions, { ids, center, radius, startAngleDeg = 0 }) => {
  const n = count(positions, ids);
  const r = Math.abs(radius);
  if (n === 0 || r < 1e-9) return clonePositions(positions);
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) pts.push(arcPoint(center, r, startAngleDeg + (360 * i) / n));
  return assign(positions, ids, pts);
};

export interface BlockParams {
  ids: string[];
  /** Dua sudut berlawanan persegi panjang (yard). */
  a: Point;
  b: Point;
  rows: number;
  cols: number;
}
/** Efektif: baris = max(rows, ceil(n/cols)) agar semua performer tertampung. */
export function blockDimensions(n: number, rows: number, cols: number): { rows: number; cols: number } {
  const c = Math.max(1, Math.floor(cols) || 1);
  const r = Math.max(1, Math.floor(rows) || 1, Math.ceil(n / c));
  return { rows: r, cols: c };
}
/**
 * Isi grid per baris, kiri→kanan lalu baris berikutnya dari a ke b. Baris pertama berada di sisi `a`.
 * Satu kolom/baris diletakkan di tengah rentang.
 */
export const blockShape: ShapeOperation<BlockParams> = (positions, { ids, a, b, rows, cols }) => {
  const n = count(positions, ids);
  if (n === 0 || (a.x === b.x && a.y === b.y)) return clonePositions(positions); // kotak tanpa luas: jangan menumpuk
  const d = blockDimensions(n, rows, cols);
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / d.cols);
    const c = i % d.cols;
    const fx = d.cols === 1 ? 0.5 : c / (d.cols - 1);
    const fy = d.rows === 1 ? 0.5 : r / (d.rows - 1);
    pts.push({ x: a.x + (b.x - a.x) * fx, y: a.y + (b.y - a.y) * fy });
  }
  return assign(positions, ids, pts);
};

/** `points`: 3 titik (kuadratik: awal, kontrol, akhir) atau 4 titik (kubik: awal, kontrol1, kontrol2, akhir). */
export interface BezierParams { ids: string[]; points: Point[] }
export const bezierShape: ShapeOperation<BezierParams> = (positions, { ids, points }) =>
  assign(positions, ids, spreadAlongPolyline(flattenBezier(points), count(positions, ids)));

/** `path`: polyline hasil gambar bebas. */
export interface FreehandParams { ids: string[]; path: Point[] }
export const freehandShape: ShapeOperation<FreehandParams> = (positions, { ids, path }) =>
  assign(positions, ids, spreadAlongPolyline(path, count(positions, ids)));

export interface SpiralParams {
  ids: string[];
  center: Point;
  /** Radius terluar. */
  radius: number;
  startAngleDeg: number;
  /** Jumlah putaran (> 0). Spiral berpilin ke dalam (radius menyusut linear ke 0) berlawanan jarum jam. */
  turns: number;
}
const SPIRAL_SEGMENTS = 720;
/** Spiral Archimedes dari radius terluar ke pusat; performer disebar merata menurut panjang kurva. */
export const spiralShape: ShapeOperation<SpiralParams> = (positions, { ids, center, radius, startAngleDeg, turns }) => {
  const n = count(positions, ids);
  const r = Math.abs(radius);
  if (n === 0 || r < 1e-9 || !(turns > 0) || !Number.isFinite(turns)) return clonePositions(positions);
  const pts: Point[] = [];
  for (let i = 0; i <= SPIRAL_SEGMENTS; i++) {
    const f = i / SPIRAL_SEGMENTS;
    pts.push(arcPoint(center, r * (1 - f), startAngleDeg + 360 * turns * f));
  }
  return assign(positions, ids, spreadAlongPolyline(pts, n));
};

export interface PolygonParams { ids: string[]; center: Point; radius: number; startAngleDeg: number; sides: number }
export const MIN_POLYGON_SIDES = 3;
export const MAX_POLYGON_SIDES = 24;
/** Poligon beraturan (sisi dibulatkan ke 3..24); performer disebar merata menurut keliling. */
export const polygonShape: ShapeOperation<PolygonParams> = (positions, { ids, center, radius, startAngleDeg, sides }) => {
  const n = count(positions, ids);
  const r = Math.abs(radius);
  if (n === 0 || r < 1e-9 || !Number.isFinite(sides)) return clonePositions(positions);
  const k = Math.min(MAX_POLYGON_SIDES, Math.max(MIN_POLYGON_SIDES, Math.round(sides)));
  const verts: Point[] = [];
  for (let i = 0; i < k; i++) verts.push(arcPoint(center, r, startAngleDeg + (360 * i) / k));
  return assign(positions, ids, spreadAlongPolyline(verts, n, true));
};
