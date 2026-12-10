import { fitCheckpoints } from "./checkpoints";
import type { Checkpoint, DrillSet, Performer, Point, Show } from "./model";

/** Operasi murni atas Show (immutable). Dipakai store; mudah diuji. */

const PALETTE = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316"];

let counter = 0;
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function addPerformer(show: Show, setId: string, at: Point, id = newId("p")): Show {
  const n = show.performers.length + 1;
  const performer: Performer = { id, label: String(n), color: PALETTE[(n - 1) % PALETTE.length] };
  return {
    ...show,
    performers: [...show.performers, performer],
    // Performer baru muncul di set yang aktif dan semua set sesudahnya; set sebelumnya tidak tersentuh.
    sets: show.sets.map((s, i) =>
      i >= show.sets.findIndex((x) => x.id === setId) ? { ...s, positions: { ...s.positions, [id]: { ...at } } } : s,
    ),
  };
}

export function movePerformers(show: Show, setId: string, moves: Record<string, Point>): Show {
  return {
    ...show,
    sets: show.sets.map((s) => (s.id === setId ? { ...s, positions: { ...s.positions, ...moves } } : s)),
  };
}

export function deletePerformers(show: Show, ids: string[]): Show {
  const gone = new Set(ids);
  return {
    ...show,
    performers: show.performers.filter((p) => !gone.has(p.id)),
    sets: show.sets.map((s) => {
      const out: DrillSet = { ...s, positions: Object.fromEntries(Object.entries(s.positions).filter(([id]) => !gone.has(id))) };
      if (s.checkpoints) out.checkpoints = pruneCheckpoints(Object.fromEntries(Object.entries(s.checkpoints).filter(([id]) => !gone.has(id))));
      if (!out.checkpoints) delete out.checkpoints;
      return out;
    }),
  };
}

/** Peta checkpoint tanpa entri kosong; undefined bila tidak ada sisa. */
export function pruneCheckpoints(map: Record<string, Checkpoint[]> | undefined): Record<string, Checkpoint[]> | undefined {
  if (!map) return undefined;
  const entries = Object.entries(map).filter(([, list]) => list.length > 0);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/** Ganti checkpoint satu performer pada transisi set `setId` → set berikutnya (daftar kosong = hapus). */
export function setCheckpoints(show: Show, setId: string, performerId: string, list: Checkpoint[]): Show {
  const sets = show.sets.map((s) => {
    if (s.id !== setId) return s;
    const map = { ...(s.checkpoints ?? {}) };
    if (list.length) map[performerId] = list;
    else delete map[performerId];
    const out: DrillSet = { ...s };
    const pruned = pruneCheckpoints(map);
    if (pruned) out.checkpoints = pruned;
    else delete out.checkpoints;
    return out;
  });
  return { ...show, sets };
}

export function recount(sets: DrillSet[]): DrillSet[] {
  let c = 0;
  return sets.map((s) => {
    const out = { ...s, startCount: c };
    c += s.durationCounts;
    return out;
  });
}

/** Tambah set kosong-turunan (salin posisi set aktif) setelah set aktif. */
export function addSet(show: Show, afterSetId: string, id = newId("set")): Show {
  return insertSetAfter(show, afterSetId, id, false);
}

export function duplicateSet(show: Show, setId: string, id = newId("set")): Show {
  return insertSetAfter(show, setId, id, true);
}

function insertSetAfter(show: Show, afterId: string, id: string, isDuplicate: boolean): Show {
  const idx = show.sets.findIndex((s) => s.id === afterId);
  if (idx < 0) return show;
  const src = show.sets[idx];
  const copy: DrillSet = {
    id,
    name: isDuplicate ? `${src.name} copy` : `Set ${show.sets.length + 1}`,
    startCount: 0,
    durationCounts: src.durationCounts,
    positions: Object.fromEntries(Object.entries(src.positions).map(([k, p]) => [k, { ...p }])),
    propPlacements: Object.fromEntries(Object.entries(src.propPlacements ?? {}).map(([k, p]) => [k, { ...p }])),
  };
  if (isDuplicate && src.notes) copy.notes = src.notes;
  if (isDuplicate && src.sketches?.length) copy.sketches = src.sketches.map((k) => ({ ...k, id: `${k.id}-c${Math.random().toString(36).slice(2, 6)}`, points: k.points.map((q) => ({ ...q })) }));
  // Set baru menyalin posisi set asal (asal → baru = diam); jalur ke set berikutnya sekarang milik set baru.
  const moved = src.checkpoints
    ? Object.fromEntries(Object.entries(src.checkpoints).map(([pid, list]) => [pid, list.map((c) => ({ ...c, id: `${c.id}-m${Math.random().toString(36).slice(2, 5)}` }))]))
    : undefined;
  if (moved) copy.checkpoints = moved;
  const base = show.sets.map((s, i) => {
    if (i !== idx || !s.checkpoints) return s;
    const { checkpoints: _drop, ...rest } = s;
    void _drop;
    return rest as DrillSet;
  });
  const sets = [...base.slice(0, idx + 1), copy, ...base.slice(idx + 1)];
  return { ...show, sets: recount(sets) };
}

/** Set terakhir tidak boleh dihapus (selalu minimal 1 set). */
export function deleteSet(show: Show, setId: string): Show {
  if (show.sets.length <= 1) return show;
  const at = show.sets.findIndex((s) => s.id === setId);
  // Set sebelumnya kini menuju tujuan lain, jadi checkpoint-nya tidak berlaku lagi.
  const rest = show.sets
    .filter((s) => s.id !== setId)
    .map((s) => {
      if (at <= 0 || s.id !== show.sets[at - 1].id || !s.checkpoints) return s;
      const { checkpoints: _drop, ...r } = s;
      void _drop;
      return r as DrillSet;
    });
  return { ...show, sets: recount(rest) };
}

export function updateSet(show: Show, setId: string, patch: Partial<Pick<DrillSet, "name" | "durationCounts" | "notes" | "sketches">>): Show {
  const sets = show.sets.map((s) => {
    if (s.id !== setId) return s;
    const next: DrillSet = { ...s, ...patch };
    if (patch.durationCounts !== undefined && s.checkpoints && patch.durationCounts !== s.durationCounts) {
      const fitted = pruneCheckpoints(Object.fromEntries(Object.entries(s.checkpoints).map(([pid, list]) => [pid, fitCheckpoints(list, s.durationCounts, patch.durationCounts!)])));
      if (fitted) next.checkpoints = fitted;
      else delete next.checkpoints;
    }
    return next;
  });
  return { ...show, sets: recount(sets) };
}
