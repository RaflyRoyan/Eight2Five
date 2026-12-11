import { checkpointsFromPath, cleanCheckpoints, insertCheckpoint, withWindow } from "./checkpoints";
import type { Checkpoint, Point, Show } from "./model";
import { setCheckpoints } from "./ops";

/** Operasi checkpoint atas Show (immutable). */

/** Transisi yang diedit: set `setId` menuju set berikutnya (null bila set terakhir / tidak ada). */
export function transitionOf(show: Show, setId: string) {
  const i = show.sets.findIndex((s) => s.id === setId);
  if (i < 0 || i >= show.sets.length - 1) return null;
  return { from: show.sets[i], to: show.sets[i + 1], index: i };
}

export interface AddCheckpointResult {
  show: Show;
  added: number;
  /** Performer yang dilewati: tidak ada di kedua set, atau tidak ada ruang count. */
  skipped: number;
}

/**
 * Tambah checkpoint di titik `at` untuk performer terpilih. Performer pertama persis di `at`; yang lain digeser
 * sebesar selisih posisi tujuannya (barisan berbelok bersama). Count dibagi sebanding jarak.
 */
export function addCheckpointAt(show: Show, setId: string, performerIds: string[], at: Point, makeId: () => string, refId?: string): AddCheckpointResult {
  const t = transitionOf(show, setId);
  if (!t) return { show, added: 0, skipped: performerIds.length };
  let next = show;
  let added = 0;
  let skipped = 0;
  let ref: Point | null = refId ? (t.to.positions[refId] ?? null) : null;
  for (const pid of performerIds) {
    const a = t.from.positions[pid];
    const b = t.to.positions[pid];
    if (!a || !b) {
      skipped++;
      continue;
    }
    ref ??= b;
    const pt = { x: at.x + (b.x - ref.x), y: at.y + (b.y - ref.y) };
    const list = insertCheckpoint(a, b, t.from.durationCounts, t.from.checkpoints?.[pid], pt, makeId());
    if (!list) {
      skipped++;
      continue;
    }
    next = setCheckpoints(next, setId, pid, list);
    added++;
  }
  return { show: next, added, skipped };
}

export type CheckpointPatch = Partial<Pick<Checkpoint, "x" | "y" | "count">>;

/** Ubah satu checkpoint. Tidak sah (count bukan bulat, di luar 1..durasi-1, atau bentrok) → show tidak berubah. Daftar diurut ulang menurut count. */
export function updateCheckpointOf(show: Show, setId: string, performerId: string, checkpointId: string, patch: CheckpointPatch): Show {
  const set = show.sets.find((s) => s.id === setId);
  const list = set?.checkpoints?.[performerId];
  if (!set || !list || !list.some((c) => c.id === checkpointId)) return show;
  const next = list.map((c) => (c.id === checkpointId ? { ...c, ...patch } : c));
  const cleaned = cleanCheckpoints(next, set.durationCounts);
  if (cleaned.length !== next.length) return show;
  // Titik tahan tetap paling awal/paling akhir.
  const hf = cleaned.findIndex((c) => c.hold === "from");
  const ht = cleaned.findIndex((c) => c.hold === "to");
  if ((hf >= 0 && hf !== 0) || (ht >= 0 && ht !== cleaned.length - 1)) return show;
  return setCheckpoints(show, setId, performerId, cleaned);
}

export function removeCheckpointOf(show: Show, setId: string, performerId: string, checkpointId: string): Show {
  const list = show.sets.find((s) => s.id === setId)?.checkpoints?.[performerId];
  if (!list) return show;
  return setCheckpoints(show, setId, performerId, list.filter((c) => c.id !== checkpointId));
}

export function clearCheckpointsOf(show: Show, setId: string, performerIds: string[]): Show {
  let next = show;
  for (const pid of performerIds) next = setCheckpoints(next, setId, pid, []);
  return next;
}

/** Atur jendela gerak (mulai/tiba, offset dari awal set) untuk beberapa performer sekaligus. Sukses = semua yang punya jalur diubah. */
export function setMoveWindow(show: Show, setId: string, performerIds: string[], start: number, end: number, makeId: () => string): { show: Show; changed: number; failed: number } {
  const t = transitionOf(show, setId);
  if (!t) return { show, changed: 0, failed: performerIds.length };
  let next = show;
  let changed = 0;
  let failed = 0;
  for (const pid of performerIds) {
    if (!t.from.positions[pid] || !t.to.positions[pid]) continue;
    const list = withWindow(t.from.checkpoints?.[pid], t.from.durationCounts, start, end, makeId);
    if (!list) {
      failed++;
      continue;
    }
    next = setCheckpoints(next, setId, pid, list);
    changed++;
  }
  return { show: next, changed, failed };
}

/**
 * Jalan berurutan: performer (urut roster) berangkat berselang `gap` count; semua bergerak selama
 * durasi - (n-1)*gap count. Null bila tidak muat.
 */
export function staggerMoves(show: Show, setId: string, performerIds: string[], gap: number, makeId: () => string): { show: Show; changed: number } | null {
  const t = transitionOf(show, setId);
  if (!t || !Number.isInteger(gap) || gap < 1) return null;
  const order = new Map(show.performers.map((p, i) => [p.id, i]));
  const ids = performerIds.filter((id) => t.from.positions[id] && t.to.positions[id]).sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  if (ids.length === 0) return null;
  const len = t.from.durationCounts - (ids.length - 1) * gap;
  if (len < 1) return null;
  let next = show;
  for (let i = 0; i < ids.length; i++) {
    const list = withWindow(t.from.checkpoints?.[ids[i]], t.from.durationCounts, i * gap, i * gap + len, makeId);
    if (!list) return null;
    next = setCheckpoints(next, setId, ids[i], list);
  }
  return { show: next, changed: ids.length };
}

/**
 * Terapkan jalur gambar tangan (yard) ke performer terpilih. Performer pertama yang punya jalur jadi acuan;
 * yang lain memakai jalur yang sama digeser sebesar selisih posisi tujuannya. Checkpoint biasa lama diganti.
 */
export function applyDrawnPath(show: Show, setId: string, performerIds: string[], drawn: Point[], makeId: () => string): { show: Show; changed: number; failed: number } {
  const t = transitionOf(show, setId);
  if (!t) return { show, changed: 0, failed: performerIds.length };
  const ids = performerIds.filter((id) => t.from.positions[id] && t.to.positions[id]);
  if (ids.length === 0) return { show, changed: 0, failed: performerIds.length };
  const ref = t.to.positions[ids[0]];
  let next = show;
  let changed = 0;
  let failed = 0;
  for (const pid of ids) {
    const b = t.to.positions[pid];
    const shifted = drawn.map((p) => ({ x: p.x + (b.x - ref.x), y: p.y + (b.y - ref.y) }));
    const list = checkpointsFromPath(t.from.positions[pid], b, t.from.durationCounts, shifted, t.from.checkpoints?.[pid], makeId);
    if (!list) {
      failed++;
      continue;
    }
    next = setCheckpoints(next, setId, pid, list);
    changed++;
  }
  return { show: next, changed, failed };
}
