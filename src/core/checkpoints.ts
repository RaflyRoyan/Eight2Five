import type { Checkpoint, Point } from "./model";

/**
 * Checkpoint = titik singgah performer pada transisi dari set A ke set berikutnya (milik set A).
 * `count` = hitungan dari awal set A (bilangan bulat, 1 sampai durasi-1). Tiap segmen lurus dengan kecepatan tetap.
 */

const EPS = 1e-9;

export interface Waypoint {
  /** Count dari awal transisi. */
  t: number;
  x: number;
  y: number;
}

export interface PathLeg {
  index: number;
  from: Point;
  to: Point;
  /** Count awal segmen dari awal transisi, dan lamanya (count). */
  startOffset: number;
  counts: number;
  /** Segmen terakhir (menuju posisi set berikutnya). */
  last: boolean;
}

/** Hanya checkpoint yang sah: angka terhingga, count bulat 1..durasi-1, urut menurut count, count kembar: yang pertama dipakai. */
export function cleanCheckpoints(cps: readonly Checkpoint[] | undefined, duration: number): Checkpoint[] {
  if (!cps || cps.length === 0 || !(duration > 1 + EPS)) return [];
  const seen = new Set<number>();
  return cps
    .filter((c) => Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isInteger(c.count) && c.count >= 1 && c.count < duration - EPS)
    .sort((a, b) => a.count - b.count)
    .filter((c) => (seen.has(c.count) ? false : (seen.add(c.count), true)));
}

export function waypointsOf(from: Point, to: Point, duration: number, cps?: readonly Checkpoint[]): Waypoint[] {
  const mid = cleanCheckpoints(cps, duration).map((c) => ({ t: c.count, x: c.x, y: c.y }));
  return [{ t: 0, x: from.x, y: from.y }, ...mid, { t: duration, x: to.x, y: to.y }];
}

/** Posisi pada count `k` (dari awal transisi; di luar rentang dijepit). Ujung persis tanpa galat pembulatan. */
export function pointAtWaypoints(w: readonly Waypoint[], k: number): Point {
  const first = w[0];
  const last = w[w.length - 1];
  if (k <= first.t) return { x: first.x, y: first.y };
  if (k >= last.t) return { x: last.x, y: last.y };
  for (let i = 0; i < w.length - 1; i++) {
    const a = w[i];
    const b = w[i + 1];
    if (k <= b.t) {
      const span = b.t - a.t;
      if (span <= 0) return { x: b.x, y: b.y };
      const u = (k - a.t) / span;
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
  }
  return { x: last.x, y: last.y };
}

export function legsOf(w: readonly Waypoint[]): PathLeg[] {
  const out: PathLeg[] = [];
  for (let i = 0; i < w.length - 1; i++) {
    out.push({
      index: i,
      from: { x: w[i].x, y: w[i].y },
      to: { x: w[i + 1].x, y: w[i + 1].y },
      startOffset: w[i].t,
      counts: w[i + 1].t - w[i].t,
      last: i === w.length - 2,
    });
  }
  return out;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Sisipkan checkpoint di titik `at`. Posisi urutannya dipilih di segmen yang paling sedikit menambah panjang jalur;
 * count dibagi sebanding jarak di antara dua tetangganya. Null bila tidak ada ruang (dua count bersebelahan sudah terpakai).
 */
export function insertCheckpoint(
  from: Point, to: Point, duration: number, existing: readonly Checkpoint[] | undefined, at: Point, id: string,
): Checkpoint[] | null {
  const w = waypointsOf(from, to, duration, existing);
  let best = -1;
  let bestCost = Infinity;
  for (let i = 0; i < w.length - 1; i++) {
    if (w[i + 1].t - w[i].t < 2) continue; // tidak ada count bulat di antara
    const cost = dist(w[i], at) + dist(at, w[i + 1]) - dist(w[i], w[i + 1]);
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  }
  if (best < 0) return null;
  const a = w[best];
  const b = w[best + 1];
  const d1 = dist(a, at);
  const d2 = dist(at, b);
  const ratio = d1 + d2 > EPS ? d1 / (d1 + d2) : 0.5;
  const count = Math.min(b.t - 1, Math.max(a.t + 1, Math.round(a.t + (b.t - a.t) * ratio)));
  return cleanCheckpoints([...cleanCheckpoints(existing, duration), { id, x: at.x, y: at.y, count }], duration);
}

/** Sesuaikan checkpoint saat durasi transisi berubah: count diskalakan lalu dibulatkan; yang tidak muat dibuang. */
export function fitCheckpoints(cps: readonly Checkpoint[] | undefined, oldDuration: number, newDuration: number): Checkpoint[] {
  if (!cps || cps.length === 0) return [];
  if (!(oldDuration > 0)) return cleanCheckpoints(cps, newDuration);
  const k = newDuration / oldDuration;
  return cleanCheckpoints(
    cps.map((c) => ({ ...c, count: Math.round(c.count * k) })),
    newDuration,
  );
}

