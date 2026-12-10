import type { Point, Show } from "./model";
import { addPerformer } from "./ops";
import { assignGroup } from "./roster";
import { shapeFromGesture, DEFAULT_TOOL_SETTINGS, type Gesture } from "./shapes/gesture";

/** Batas performer sekali "+ Banyak". */
export const MAX_BULK = 25;
export type BulkKind = "line" | "circle" | "block";

export interface BulkOptions {
  kind: BulkKind;
  count: number;
  rows: number;
  cols: number;
}

export const DEFAULT_BULK: BulkOptions = { kind: "line", count: 8, rows: 3, cols: 5 };

const clampInt = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(v) ? v : lo)));

/** Rapikan opsi: jumlah 1..25; blok = baris x kolom dengan hasil kali <= 25 (kolom dikurangi bila perlu). */
export function normalizeBulk(o: BulkOptions): BulkOptions {
  const rows = clampInt(o.rows, 1, MAX_BULK);
  const cols = clampInt(o.cols, 1, Math.floor(MAX_BULK / rows));
  return { kind: o.kind, count: o.kind === "block" ? rows * cols : clampInt(o.count, 1, MAX_BULK), rows, cols };
}

/** Titik performer baru (yard) untuk satu gestur drag. Urutan titik = urutan nomor performer yang akan dibuat. */
export function bulkPoints(opts: BulkOptions, g: Gesture): Point[] {
  const o = normalizeBulk(opts);
  const ids = Array.from({ length: o.count }, (_, i) => `n${i}`);
  const seed = Object.fromEntries(ids.map((id) => [id, { x: 0, y: 0 }]));
  const out = shapeFromGesture(o.kind, seed, ids, g, { ...DEFAULT_TOOL_SETTINGS, blockRows: o.rows, blockCols: o.cols });
  return ids.map((id) => out[id]).filter((p): p is Point => !!p);
}

/**
 * Tambah banyak performer sekaligus di set aktif (dan set sesudahnya, seperti `addPerformer`).
 * `groupId` opsional: performer baru langsung masuk grup itu (warna mengikuti grup).
 */
export function addPerformersAt(show: Show, setId: string, points: Point[], groupId: string | null = null): { show: Show; ids: string[] } {
  let next = show;
  const ids: string[] = [];
  for (const p of points.slice(0, MAX_BULK)) {
    next = addPerformer(next, setId, p);
    ids.push(next.performers[next.performers.length - 1].id);
  }
  if (groupId && ids.length) next = assignGroup(next, ids, groupId);
  return { show: next, ids };
}
