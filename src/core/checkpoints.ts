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

/** Titik tahan memakai posisi awal/tujuan terkini (ikut bergeser bila posisi set diedit). */
export function resolveCheckpoints(from: Point, to: Point, cps: readonly Checkpoint[]): Checkpoint[] {
  return cps.map((c) => (c.hold === "from" ? { ...c, x: from.x, y: from.y } : c.hold === "to" ? { ...c, x: to.x, y: to.y } : c));
}

export function waypointsOf(from: Point, to: Point, duration: number, cps?: readonly Checkpoint[]): Waypoint[] {
  const mid = resolveCheckpoints(from, to, cleanCheckpoints(cps, duration)).map((c) => ({ t: c.count, x: c.x, y: c.y }));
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


/** Jendela gerak performer: mulai bergerak di count `start`, tiba di count `end` (dari awal set; 0..durasi). */
export function windowOf(cps: readonly Checkpoint[] | undefined, duration: number): { start: number; end: number } {
  const l = cleanCheckpoints(cps, duration);
  return { start: l.find((c) => c.hold === "from")?.count ?? 0, end: l.find((c) => c.hold === "to")?.count ?? duration };
}

/**
 * Atur jendela gerak. Checkpoint biasa dipetakan ulang ke dalam jendela baru. Null bila tidak sah
 * (bukan bilangan bulat, di luar 0..durasi, kurang dari 1 count, atau tidak muat untuk checkpoint biasa).
 */
export function withWindow(cps: readonly Checkpoint[] | undefined, duration: number, start: number, end: number, makeId: () => string): Checkpoint[] | null {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > duration || end - start < 1) return null;
  const list = cleanCheckpoints(cps, duration);
  const old = windowOf(list, duration);
  const mids = list.filter((c) => !c.hold);
  if (mids.length > end - start - 1) return null;
  const span = Math.max(1, old.end - old.start);
  let counts = mids.map((c) => Math.round(start + ((c.count - old.start) / span) * (end - start)));
  for (let i = 0; i < counts.length; i++) counts[i] = Math.min(end - 1, Math.max(start + 1, i > 0 ? Math.max(counts[i], counts[i - 1] + 1) : counts[i]));
  for (let i = counts.length - 2; i >= 0; i--) counts[i] = Math.min(counts[i], counts[i + 1] - 1);
  const out: Checkpoint[] = [];
  const hf = list.find((c) => c.hold === "from");
  const ht = list.find((c) => c.hold === "to");
  if (start > 0) out.push({ id: hf?.id ?? makeId(), x: 0, y: 0, count: start, hold: "from" });
  mids.forEach((c, i) => out.push({ ...c, count: counts[i] }));
  if (end < duration) out.push({ id: ht?.id ?? makeId(), x: 0, y: 0, count: end, hold: "to" });
  return cleanCheckpoints(out, duration).length === out.length ? out : null;
}

function perpDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  if (l2 < EPS) return Math.hypot(p.x - a.x, p.y - a.y);
  const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - (a.x + dx * u), p.y - (a.y + dy * u));
}

/** Ramer–Douglas–Peucker: kembalikan indeks titik yang dipertahankan (ujung selalu ikut). */
function simplifyIdx(pts: readonly Point[], tol: number): number[] {
  const keep = new Set<number>([0, pts.length - 1]);
  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    let far = -1;
    let fd = tol;
    for (let i = s + 1; i < e; i++) {
      const d = perpDist(pts[i], pts[s], pts[e]);
      if (d > fd) {
        fd = d;
        far = i;
      }
    }
    if (far >= 0) {
      keep.add(far);
      stack.push([s, far], [far, e]);
    }
  }
  return [...keep].sort((a, b) => a - b);
}

/**
 * Ubah jalur gambar tangan menjadi checkpoint: disederhanakan (toleransi 0,6 yd, dinaikkan bila terlalu banyak untuk
 * count yang ada), count dibagi sebanding panjang jalur di dalam jendela gerak performer. Titik tahan dipertahankan.
 * Jalur hampir lurus → tanpa checkpoint biasa. Null bila tidak ada count tersisa.
 */
export function checkpointsFromPath(
  from: Point, to: Point, duration: number, drawn: readonly Point[], existing: readonly Checkpoint[] | undefined, makeId: () => string,
): Checkpoint[] | null {
  const { start, end } = windowOf(existing, duration);
  const holds = cleanCheckpoints(existing, duration).filter((c) => c.hold);
  const base = withWindow(holds, duration, start, end, makeId);
  if (!base) return null;
  const room = end - start - 1;
  const all = [from, ...drawn, to];
  let tol = 0.6;
  let idx = simplifyIdx(all, tol);
  while (idx.length - 2 > room && tol < 200) {
    tol *= 1.4;
    idx = simplifyIdx(all, tol);
  }
  if (idx.length - 2 > room) return null;
  const pts = idx.map((i) => all[i]);
  if (pts.length <= 2) return base;
  let total = 0;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    total += dist(pts[i - 1], pts[i]);
    cum.push(total);
  }
  if (total < EPS) return null;
  const counts: number[] = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const want = Math.round(start + ((end - start) * cum[i]) / total);
    counts.push(Math.min(end - 1, Math.max(start + 1, i > 1 ? Math.max(want, counts[counts.length - 1] + 1) : want)));
  }
  for (let i = counts.length - 2; i >= 0; i--) counts[i] = Math.min(counts[i], counts[i + 1] - 1);
  const mids = counts.map((count, i) => ({ id: makeId(), x: pts[i + 1].x, y: pts[i + 1].y, count }));
  const out = cleanCheckpoints([...base, ...mids], duration);
  return out.length === base.length + mids.length ? out : null;
}
