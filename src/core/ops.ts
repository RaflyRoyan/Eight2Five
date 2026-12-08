import type { DrillSet, Performer, Point, Show } from "./model";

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
    sets: show.sets.map((s) => ({
      ...s,
      positions: Object.fromEntries(Object.entries(s.positions).filter(([id]) => !gone.has(id))),
    })),
  };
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
  const sets = [...show.sets.slice(0, idx + 1), copy, ...show.sets.slice(idx + 1)];
  return { ...show, sets: recount(sets) };
}

/** Set terakhir tidak boleh dihapus (selalu minimal 1 set). */
export function deleteSet(show: Show, setId: string): Show {
  if (show.sets.length <= 1) return show;
  return { ...show, sets: recount(show.sets.filter((s) => s.id !== setId)) };
}

export function updateSet(show: Show, setId: string, patch: Partial<Pick<DrillSet, "name" | "durationCounts" | "notes" | "sketches">>): Show {
  const sets = show.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s));
  return { ...show, sets: recount(sets) };
}
