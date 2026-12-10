import { legsOf, pointAtWaypoints, waypointsOf, type Waypoint } from "../checkpoints";
import { linearPath } from "../playback/pathStrategy";
import { fieldBounds, type FieldRef } from "../field";
import type { DrillSet, Point, ValidationSettings } from "../model";
import type { ValidationKind } from "../contracts";

/** Toleransi numerik (yard). Menjaga batas tepat (mis. N=6, jarak 1,0) tetap aman. */
export const EPS = 1e-9;

/** Isu mentah hasil satu transisi; pesan dibangun belakangan (butuh label performer) sehingga cache tidak bergantung label. */
export interface RawIssue {
  kind: ValidationKind;
  setId: string;
  setIndex: number;
  /** Count absolut awal masalah. */
  count: number;
  /** Count absolut akhir rentang (tabrakan/keluar lapangan); sama dengan `count` untuk jenis lain. */
  endCount: number;
  performerIds: string[];
  at: Point[];
  /** collision: jarak minimum (yd). step-too-large: N. */
  value?: number;
}

export interface TransitionInput {
  from: DrillSet;
  /** null = show satu set: hanya posisi set itu yang diperiksa (tabrakan + batas). */
  to: DrillSet | null;
  fromIndex: number;
  /** Periksa count awal (k=0)? False bila count itu sudah diperiksa sebagai akhir transisi sebelumnya. */
  includeStart: boolean;
  field: FieldRef;
  settings: ValidationSettings;
}

const finitePoint = (p: Point | undefined): p is Point => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

/** Count sampel dalam transisi: bilangan bulat 0..D ditambah D bila pecahan. */
export function sampleOffsets(duration: number, includeStart: boolean): number[] {
  const out: number[] = [];
  for (let k = includeStart ? 0 : 1; k <= Math.floor(duration + EPS); k++) out.push(k);
  if (Math.abs(duration - Math.round(duration)) > EPS) out.push(duration);
  return out;
}

const pairKey = (a: string, b: string) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);
const sortedPair = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

/**
 * Hitung semua isu satu transisi. Murni. Performer yang tidak ada di kedua set, atau berkoordinat
 * bukan-angka, dilewati. Transisi dengan durasi <= 0 / bukan angka tidak menghasilkan isu (kecuali show satu set).
 */
export function computeTransition(input: TransitionInput): RawIssue[] {
  const { from, to, fromIndex, field: fieldRef, settings } = input;
  const single = to === null;
  const dest = to ?? from;
  const D = single ? 0 : from.durationCounts;
  if (!single && !(Number.isFinite(D) && D > 0)) return [];
  if (!Number.isFinite(from.startCount)) return [];

  // peserta
  const ids: string[] = [];
  const ax: number[] = [];
  const ay: number[] = [];
  const bx: number[] = [];
  const by: number[] = [];
  for (const id of Object.keys(from.positions)) {
    const a = from.positions[id];
    const b = dest.positions[id];
    if (!finitePoint(a) || !finitePoint(b)) continue;
    ids.push(id);
    ax.push(a.x);
    ay.push(a.y);
    bx.push(b.x);
    by.push(b.y);
  }
  const n = ids.length;
  const out: RawIssue[] = [];
  if (n === 0) return out;
  // Jalur dengan checkpoint (null = lurus, jalur cepat).
  const wps: Array<Waypoint[] | null> = ids.map((id, i) => {
    const cps = from.checkpoints?.[id];
    if (single || !cps || cps.length === 0) return null;
    const w = waypointsOf({ x: ax[i], y: ay[i] }, { x: bx[i], y: by[i] }, D, cps);
    return w.length > 2 ? w : null;
  });
  const base = { setId: from.id, setIndex: fromIndex };

  // ---- ukuran langkah ----
  if (!single) {
    for (let i = 0; i < n; i++) {
      const w = wps[i];
      if (w) {
        // Per segmen: yang paling cepat (N-to-5 terkecil) dilaporkan sekali per performer.
        let worst: { steps: number; from: Point; to: Point; offset: number } | null = null;
        for (const leg of legsOf(w)) {
          const d = Math.hypot(leg.to.x - leg.from.x, leg.to.y - leg.from.y);
          if (d <= EPS) continue;
          const steps = (leg.counts * 5) / d;
          if (!worst || steps < worst.steps) worst = { steps, from: leg.from, to: leg.to, offset: leg.startOffset };
        }
        if (worst && worst.steps < settings.minStepsToFive - EPS) {
          out.push({
            ...base, kind: "step-too-large", count: from.startCount + worst.offset, endCount: from.startCount + worst.offset,
            performerIds: [ids[i]], at: [worst.from, worst.to], value: worst.steps,
          });
        }
        continue;
      }
      const d = Math.hypot(bx[i] - ax[i], by[i] - ay[i]);
      if (d <= EPS) continue; // hold
      const steps = (D * 5) / d;
      if (steps < settings.minStepsToFive - EPS) {
        out.push({
          ...base, kind: "step-too-large", count: from.startCount, endCount: from.startCount,
          performerIds: [ids[i]], at: [{ x: ax[i], y: ay[i] }, { x: bx[i], y: by[i] }], value: steps,
        });
      }
    }
  }

  const offsets = single ? [0] : sampleOffsets(D, input.includeStart);
  const field = fieldBounds(fieldRef);
  const px = new Float64Array(n);
  const py = new Float64Array(n);

  // ---- tabrakan + keluar lapangan per sampel ----
  const minD = settings.minDistanceYards;
  const checkCollision = Number.isFinite(minD) && minD > 0;
  const cell = checkCollision ? minD : 1;
  const open = new Map<string, { a: number; b: number; start: number; end: number; best: number; at: Point[] }>();
  const done: { a: number; b: number; start: number; end: number; best: number; at: Point[] }[] = [];
  const oob = new Map<number, { start: number; at: Point }>();
  const oobDone = new Set<number>();
  const collidedPairs = new Set<string>();

  for (const k of offsets) {
    const count = from.startCount + k;
    const t = single ? 0 : k / D;
    for (let i = 0; i < n; i++) {
      const w = wps[i];
      const p = w ? pointAtWaypoints(w, k) : linearPath.pointAt({ x: ax[i], y: ay[i] }, { x: bx[i], y: by[i] }, t, undefined as never);
      px[i] = p.x;
      py[i] = p.y;
    }

    if (settings.checkBounds) {
      for (let i = 0; i < n; i++) {
        if (oobDone.has(i)) continue;
        if (px[i] < field.x - EPS || px[i] > field.x + field.width + EPS || py[i] < field.y - EPS || py[i] > field.y + field.height + EPS) {
          oob.set(i, { start: count, at: { x: px[i], y: py[i] } });
          oobDone.add(i);
        }
      }
    }

    if (checkCollision && n > 1) {
      const seen = new Set<string>();
      const grid = new Map<number, number[]>();
      const cellOf = (v: number) => Math.floor(v / cell);
      const keyOf = (cx: number, cy: number) => cx * 4194304 + cy;
      for (let i = 0; i < n; i++) {
        const key = keyOf(cellOf(px[i]), cellOf(py[i]));
        const list = grid.get(key);
        if (list) list.push(i);
        else grid.set(key, [i]);
      }
      const test = (i: number, j: number) => {
        const d = Math.hypot(px[i] - px[j], py[i] - py[j]);
        if (!(d < minD - EPS)) return;
        const key = pairKey(ids[i], ids[j]);
        seen.add(key);
        collidedPairs.add(key);
        const cur = open.get(key);
        const at = [{ x: px[i], y: py[i] }, { x: px[j], y: py[j] }];
        if (cur) {
          cur.end = count;
          if (d < cur.best) {
            cur.best = d;
            cur.at = at;
          }
        } else open.set(key, { a: i, b: j, start: count, end: count, best: d, at });
      };
      for (const list of grid.values()) {
        for (let u = 0; u < list.length; u++) for (let v = u + 1; v < list.length; v++) test(list[u], list[v]);
        // tetangga maju: hitung cx/cy dari anggota pertama (semua anggota sel yang sama punya sel sama)
        const i0 = list[0];
        const cx = cellOf(px[i0]);
        const cyy = cellOf(py[i0]);
        for (const [dx, dy] of FORWARD) {
          const other = grid.get(keyOf(cx + dx, cyy + dy));
          if (!other) continue;
          for (const i of list) for (const j of other) test(i, j);
        }
      }
      for (const [key, cur] of open) {
        if (!seen.has(key)) {
          done.push(cur);
          open.delete(key);
        }
      }
    }
  }
  for (const cur of open.values()) done.push(cur);

  for (const c of done) {
    out.push({
      ...base, kind: "collision", count: c.start, endCount: c.end,
      performerIds: [...sortedPair(ids[c.a], ids[c.b])], at: c.at, value: c.best,
    });
  }
  for (const [i, o] of oob) {
    out.push({ ...base, kind: "out-of-bounds", count: o.start, endCount: o.start, performerIds: [ids[i]], at: [o.at] });
  }

  // ---- jalur menyilang ----
  if (!single && n > 1) {
    interface Seg { o: number; x1: number; y1: number; x2: number; y2: number; minX: number; maxX: number; minY: number; maxY: number }
    const segs: Seg[] = [];
    for (let i = 0; i < n; i++) {
      const w = wps[i];
      const legs = w
        ? legsOf(w).map((l) => [l.from.x, l.from.y, l.to.x, l.to.y] as const)
        : [[ax[i], ay[i], bx[i], by[i]] as const];
      for (const [x1, y1, x2, y2] of legs) {
        if (Math.hypot(x2 - x1, y2 - y1) <= EPS) continue;
        segs.push({ o: i, x1, y1, x2, y2, minX: Math.min(x1, x2), maxX: Math.max(x1, x2), minY: Math.min(y1, y2), maxY: Math.max(y1, y2) });
      }
    }
    segs.sort((p, q) => p.minX - q.minX);
    const reported = new Set<string>();
    for (let u = 0; u < segs.length; u++) {
      const si = segs[u];
      for (let v = u + 1; v < segs.length; v++) {
        const sj = segs[v];
        if (sj.minX > si.maxX + EPS) break;
        if (sj.o === si.o) continue;
        if (sj.maxY < si.minY - EPS || sj.minY > si.maxY + EPS) continue;
        const hit = properCrossing(si.x1, si.y1, si.x2, si.y2, sj.x1, sj.y1, sj.x2, sj.y2);
        if (!hit) continue;
        const key = pairKey(ids[si.o], ids[sj.o]);
        if (collidedPairs.has(key) || reported.has(key)) continue;
        reported.add(key);
        out.push({
          ...base, kind: "path-cross", count: from.startCount, endCount: from.startCount,
          performerIds: [...sortedPair(ids[si.o], ids[sj.o])], at: [hit],
        });
      }
    }
  }
  return out;
}

const FORWARD: [number, number][] = [[1, 0], [-1, 1], [0, 1], [1, 1]];

/** Perpotongan sejati dua segmen (titik dalam keduanya, bukan hanya menyentuh ujung / sejajar). */
export function properCrossing(
  x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, x4: number, y4: number,
): Point | null {
  const orient = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const len1 = Math.hypot(x2 - x1, y2 - y1);
  const len2 = Math.hypot(x4 - x3, y4 - y3);
  const tol1 = EPS * Math.max(1, len2);
  const tol2 = EPS * Math.max(1, len1);
  const d1 = orient(x3, y3, x4, y4, x1, y1);
  const d2 = orient(x3, y3, x4, y4, x2, y2);
  const d3 = orient(x1, y1, x2, y2, x3, y3);
  const d4 = orient(x1, y1, x2, y2, x4, y4);
  if (!((d1 > tol1 && d2 < -tol1) || (d1 < -tol1 && d2 > tol1))) return null;
  if (!((d3 > tol2 && d4 < -tol2) || (d3 < -tol2 && d4 > tol2))) return null;
  const t = d1 / (d1 - d2);
  return { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t };
}
