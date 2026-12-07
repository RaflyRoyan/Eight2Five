import type { Point, Positions } from "../model";
import type { ShapeOperation } from "../contracts";
import { centroid, clonePositions, presentIds } from "./geometry";

/**
 * Operasi atas seleksi. Murni; tidak memutasi masukan. Seleksi kosong → salinan tanpa perubahan.
 * Konvensi layar: y besar = atas layar (sideline depan y=0 di bawah).
 */

export type AlignMode = "left" | "right" | "top" | "bottom" | "centerH" | "centerV";

export interface AlignParams { ids: string[]; mode: AlignMode }
/**
 * left/right: samakan x ke min/max. top/bottom: samakan y ke max (atas layar) / min.
 * centerH: samakan x ke tengah kotak pembatas (semua di satu kolom vertikal); centerV: samakan y ke tengah kotak pembatas.
 */
export const alignOp: ShapeOperation<AlignParams> = (positions, { ids, mode }) => {
  const out = clonePositions(positions);
  const list = presentIds(positions, ids);
  if (list.length === 0) return out;
  const xs = list.map((i) => positions[i].x);
  const ys = list.map((i) => positions[i].y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  for (const id of list) {
    const p = out[id];
    if (mode === "left") p.x = minX;
    else if (mode === "right") p.x = maxX;
    else if (mode === "top") p.y = maxY;
    else if (mode === "bottom") p.y = minY;
    else if (mode === "centerH") p.x = (minX + maxX) / 2;
    else p.y = (minY + maxY) / 2;
  }
  return out;
};

export interface DistributeParams { ids: string[]; axis: "H" | "V" }
/**
 * Jarak antar performer sama sepanjang sumbu (H = x, V = y). Dua ujung (min/max) tetap; yang di tengah
 * diurutkan menurut koordinat (bukan urutan seleksi). Koordinat lain tidak berubah. Perlu >= 3 performer.
 */
export const distributeOp: ShapeOperation<DistributeParams> = (positions, { ids, axis }) => {
  const out = clonePositions(positions);
  const list = presentIds(positions, ids);
  if (list.length < 3) return out;
  const key = axis === "H" ? "x" : "y";
  const sorted = [...list].sort((a, b) => positions[a][key] - positions[b][key]);
  const lo = positions[sorted[0]][key];
  const hi = positions[sorted[sorted.length - 1]][key];
  sorted.forEach((id, i) => {
    out[id][key] = lo + ((hi - lo) * i) / (sorted.length - 1);
  });
  return out;
};

function aroundCentroid(positions: Positions, ids: string[], f: (p: Point, c: Point) => Point): Positions {
  const out = clonePositions(positions);
  const list = presentIds(positions, ids);
  if (list.length === 0) return out;
  const c = centroid(list.map((i) => positions[i]));
  for (const id of list) out[id] = f(positions[id], c);
  return out;
}

export interface RotateParams { ids: string[]; degrees: number }
/** Putar sekitar centroid seleksi. Positif = berlawanan jarum jam seperti terlihat di layar. */
export const rotateOp: ShapeOperation<RotateParams> = (positions, { ids, degrees }) => {
  const a = (degrees * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return aroundCentroid(positions, ids, (p, c) => {
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
  });
};

export interface FlipParams { ids: string[]; axis: "H" | "V" }
/** Cermin sekitar centroid. H = kiri↔kanan (x), V = atas↔bawah (y). */
export const flipOp: ShapeOperation<FlipParams> = (positions, { ids, axis }) =>
  aroundCentroid(positions, ids, (p, c) => (axis === "H" ? { x: 2 * c.x - p.x, y: p.y } : { x: p.x, y: 2 * c.y - p.y }));

export interface ScaleParams { ids: string[]; factor: number }
/** Expand (factor > 1) / contract (0 < factor < 1) sekitar centroid. factor tidak terhingga atau <= 0 → tanpa perubahan. */
export const scaleOp: ShapeOperation<ScaleParams> = (positions, { ids, factor }) => {
  if (!Number.isFinite(factor) || factor <= 0) return clonePositions(positions);
  return aroundCentroid(positions, ids, (p, c) => ({ x: c.x + (p.x - c.x) * factor, y: c.y + (p.y - c.y) * factor }));
};

/** Delta posisi (baru - lama) untuk `ids` yang berubah; siap untuk useEditor.moveSelected. */
export function positionDeltas(before: Positions, after: Positions, ids: string[]): Record<string, Point> {
  const out: Record<string, Point> = {};
  for (const id of presentIds(before, ids)) {
    const a = after[id];
    if (!a) continue;
    const dx = a.x - before[id].x;
    const dy = a.y - before[id].y;
    if (dx !== 0 || dy !== 0) out[id] = { x: dx, y: dy };
  }
  return out;
}
