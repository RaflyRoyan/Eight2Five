import type { Checkpoint, DrillSet, Performer, PerformerGroup, Positions, Show, Sketch } from "./model";
import { newId, recount } from "./ops";

/** Salinan set untuk ditempel di show lain (atau yang sama). Properti tidak ikut (id-nya milik show asal, D42). */
export interface SetClip {
  performers: Performer[];
  groups: PerformerGroup[];
  sets: Array<{ name: string; durationCounts: number; positions: Positions; notes?: string; sketches?: Sketch[]; checkpoints?: Record<string, Checkpoint[]> }>;
}

/** Salin set menurut urutan di show (bukan urutan argumen). Null jika tidak ada set cocok. */
export function copySets(show: Show, setIds: string[]): SetClip | null {
  const want = new Set(setIds);
  const picked = show.sets.filter((s) => want.has(s.id));
  if (picked.length === 0) return null;
  const used = new Set<string>();
  for (const s of picked) for (const id of Object.keys(s.positions)) used.add(id);
  const performers = show.performers.filter((p) => used.has(p.id)).map((p) => ({ ...p }));
  const groupIds = new Set(performers.map((p) => p.groupId).filter((g): g is string => !!g));
  return structuredClone({
    performers,
    groups: show.groups.filter((g) => groupIds.has(g.id)),
    sets: picked.map((s) => ({
      name: s.name,
      durationCounts: s.durationCounts,
      positions: s.positions,
      ...(s.notes ? { notes: s.notes } : {}),
      ...(s.sketches?.length ? { sketches: s.sketches } : {}),
      ...(s.checkpoints && Object.keys(s.checkpoints).length ? { checkpoints: s.checkpoints } : {}),
    })),
  });
}

export interface PasteResult {
  show: Show;
  /** Performer di clip yang cocok dengan performer di show tujuan (kode sama). */
  matched: number;
  /** Performer baru yang ditambahkan (kode belum ada di tujuan). */
  added: number;
  insertedSetIds: string[];
}

/**
 * Tempel set setelah `afterSetId`. Performer dicocokkan lewat kode (label); yang belum ada ditambahkan (grup dicocokkan lewat nama,
 * dibuat bila belum ada). Performer baru hanya punya posisi di set yang ditempel. Count dihitung ulang.
 */
export function pasteSets(show: Show, afterSetId: string, clip: SetClip, makeId: (prefix: string) => string = newId): PasteResult {
  const idx = show.sets.findIndex((s) => s.id === afterSetId);
  if (idx < 0 || clip.sets.length === 0) return { show, matched: 0, added: 0, insertedSetIds: [] };

  let groups = show.groups;
  const groupMap = new Map<string, string>();
  for (const g of clip.groups) {
    let hit = groups.find((x) => x.name.toLowerCase() === g.name.toLowerCase());
    if (!hit) {
      hit = { id: makeId("grp"), name: g.name, color: g.color, ...(g.shape ? { shape: g.shape } : {}) };
      groups = [...groups, hit];
    }
    groupMap.set(g.id, hit.id);
  }

  const performers = [...show.performers];
  const idMap = new Map<string, string>();
  let matched = 0;
  let added = 0;
  for (const cp of clip.performers) {
    const hit = performers.find((p) => p.label === cp.label);
    if (hit) {
      idMap.set(cp.id, hit.id);
      matched++;
    } else {
      const np: Performer = { ...cp, id: makeId("p") };
      if (cp.groupId) np.groupId = groupMap.get(cp.groupId);
      if (!np.groupId) delete np.groupId;
      performers.push(np);
      idMap.set(cp.id, np.id);
      added++;
    }
  }

  const inserted: DrillSet[] = clip.sets.map((cs, ci) => {
    const positions: Positions = {};
    for (const [pid, pt] of Object.entries(cs.positions)) {
      const target = idMap.get(pid);
      if (target) positions[target] = { x: pt.x, y: pt.y };
    }
    const set: DrillSet = { id: makeId("set"), name: cs.name, startCount: 0, durationCounts: cs.durationCounts, positions };
    if (cs.notes) set.notes = cs.notes;
    if (cs.sketches?.length) set.sketches = cs.sketches.map((k) => ({ ...k, id: makeId("sk") }));
    // Checkpoint hanya ikut bila set tujuannya juga ikut ditempel (set terakhir tujuannya berubah).
    if (cs.checkpoints && ci < clip.sets.length - 1) {
      const map: Record<string, Checkpoint[]> = {};
      for (const [pid, list] of Object.entries(cs.checkpoints)) {
        const target = idMap.get(pid);
        if (target && list.length) map[target] = list.map((c) => ({ ...c, id: makeId("cp") }));
      }
      if (Object.keys(map).length) set.checkpoints = map;
    }
    return set;
  });

  // Set yang kini diikuti set tempelan menuju tujuan baru: checkpoint lamanya tidak berlaku.
  const head = show.sets.slice(0, idx + 1).map((s, i) => {
    if (i !== idx || !s.checkpoints) return s;
    const { checkpoints: _drop, ...r } = s;
    void _drop;
    return r as DrillSet;
  });
  const sets = recount([...head, ...inserted, ...show.sets.slice(idx + 1)]);
  return { show: { ...show, performers, groups, sets }, matched, added, insertedSetIds: inserted.map((s) => s.id) };
}
