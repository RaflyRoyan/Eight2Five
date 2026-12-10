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

export type PivotAbout = "first" | "last" | "center";
export interface PivotParams { ids: string[]; about: PivotAbout; degrees: number }
/**
 * Putar seleksi di titik poros: performer pertama/terakhir menurut urutan seleksi, atau centroid.
 * Positif = berlawanan jarum jam. Slant = pivot 45 derajat, flank = pivot 90 derajat (D40).
 */
export const pivotOp: ShapeOperation<PivotParams> = (positions, { ids, about, degrees }) => {
  const list = presentIds(positions, ids);
  const out = clonePositions(positions);
  if (list.length === 0 || !Number.isFinite(degrees)) return out;
  const c = about === "first" ? positions[list[0]] : about === "last" ? positions[list[list.length - 1]] : centroid(list.map((i) => positions[i]));
  const a = (degrees * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  for (const id of list) {
    const dx = positions[id].x - c.x;
    const dy = positions[id].y - c.y;
    out[id] = { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
  }
  return out;
};

export interface CounterMarchParams { ids: string[] }
/** Counter march: bentuk tetap, tetapi urutan performer dibalik (pertama bertukar dengan terakhir, dst.). */
export const counterMarchOp: ShapeOperation<CounterMarchParams> = (positions, { ids }) => {
  const list = presentIds(positions, ids);
  const out = clonePositions(positions);
  list.forEach((id, i) => {
    const src = positions[list[list.length - 1 - i]];
    out[id] = { x: src.x, y: src.y };
  });
  return out;
};

export interface StaggerParams { ids: string[]; offset: number }
/**
 * Stagger: performer ke-2, ke-4, ... (urutan seleksi) bergeser `offset` yard tegak lurus garis performer pertama ke terakhir
 * (positif = sisi kiri arah itu). Jika pertama dan terakhir berimpit, tegak lurus sumbu x (ke arah y).
 */
export const staggerOp: ShapeOperation<StaggerParams> = (positions, { ids, offset }) => {
  const list = presentIds(positions, ids);
  const out = clonePositions(positions);
  if (list.length < 2 || !Number.isFinite(offset)) return out;
  const a = positions[list[0]];
  const b = positions[list[list.length - 1]];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = len < 1e-9 ? 0 : -(b.y - a.y) / len;
  const ny = len < 1e-9 ? 1 : (b.x - a.x) / len;
  list.forEach((id, i) => {
    if (i % 2 === 1) out[id] = { x: positions[id].x + nx * offset, y: positions[id].y + ny * offset };
  });
  return out;
};

export interface PushParams { ids: string[]; dx: number; dy: number }
/** Geser seleksi sejauh (dx, dy) yard. */
export const pushOp: ShapeOperation<PushParams> = (positions, { ids, dx, dy }) => {
  const out = clonePositions(positions);
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return out;
  for (const id of presentIds(positions, ids)) out[id] = { x: positions[id].x + dx, y: positions[id].y + dy };
  return out;
};

export interface MorphParams { ids: string[]; target: Positions; t: number }
/** Morph: tiap performer bergerak sejauh pecahan `t` (0..1) menuju posisinya di `target`; tanpa target = tidak berubah. */
export const morphOp: ShapeOperation<MorphParams> = (positions, { ids, target, t }) => {
  const out = clonePositions(positions);
  if (!Number.isFinite(t)) return out;
  const f = Math.max(0, Math.min(1, t));
  for (const id of presentIds(positions, ids)) {
    const to = target[id];
    if (!to) continue;
    out[id] = { x: positions[id].x + (to.x - positions[id].x) * f, y: positions[id].y + (to.y - positions[id].y) * f };
  }
  return out;
};

export interface StraightenParams { ids: string[]; even?: boolean }
/**
 * Luruskan: proyeksikan performer ke garis lurus terbaik (kuadrat terkecil total) melalui centroid;
 * urutan sepanjang garis dipertahankan. Garis yang miring kurang dari 3° dikunci tepat horizontal/vertikal. `even` = jarak antar performer disamakan antara dua ujung.
 * Perlu >= 2 performer.
 */
export const straightenOp: ShapeOperation<StraightenParams> = (positions, { ids, even }) => {
  const out = clonePositions(positions);
  const list = presentIds(positions, ids);
  if (list.length < 2) return out;
  const pts = list.map((i) => positions[i]);
  const c = centroid(pts);
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of pts) {
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  let theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  // Hampir sejajar sumbu lapangan (dalam 3°) dianggap sejajar: kunci tepat horizontal/vertikal.
  const SNAP = Math.sin((3 * Math.PI) / 180);
  if (Math.abs(Math.sin(theta)) < SNAP) theta = 0;
  else if (Math.abs(Math.cos(theta)) < SNAP) theta = Math.PI / 2;
  const ux = Math.cos(theta);
  const uy = Math.sin(theta);
  const t = new Map(list.map((id) => [id, (positions[id].x - c.x) * ux + (positions[id].y - c.y) * uy] as const));
  const sorted = [...list].sort((a, b) => t.get(a)! - t.get(b)!);
  const lo = t.get(sorted[0])!;
  const hi = t.get(sorted[sorted.length - 1])!;
  sorted.forEach((id, k) => {
    const tt = even ? lo + ((hi - lo) * k) / (sorted.length - 1) : t.get(id)!;
    out[id] = { x: c.x + ux * tt, y: c.y + uy * tt };
  });
  return out;
};
