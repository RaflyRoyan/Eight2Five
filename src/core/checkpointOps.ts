import { cleanCheckpoints, insertCheckpoint } from "./checkpoints";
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
export function addCheckpointAt(show: Show, setId: string, performerIds: string[], at: Point, makeId: () => string): AddCheckpointResult {
  const t = transitionOf(show, setId);
  if (!t) return { show, added: 0, skipped: performerIds.length };
  let next = show;
  let added = 0;
  let skipped = 0;
  let ref: Point | null = null;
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
