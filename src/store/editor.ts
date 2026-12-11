import { create } from "zustand";
import {
  addPerformer as opAddPerformer,
  addPerformersAt as opAddPerformersAt,
  addCheckpointAt as opAddCheckpointAt,
  applyDrawnPath as opApplyDrawnPath,
  setMoveWindow as opSetMoveWindow,
  staggerMoves as opStaggerMoves,
  updateCheckpointOf,
  removeCheckpointOf,
  clearCheckpointsOf,
  transitionOf,
  addSet as opAddSet,
  createEmptyShow,
  deletePerformers as opDeletePerformers,
  deleteSet as opDeleteSet,
  duplicateSet as opDuplicateSet,
  movePerformers as opMovePerformers,
  updateSet as opUpdateSet,
  addGroup as opAddGroup,
  pasteSets as opPasteSets,
  addSketchTo,
  removeSketchFrom,
  makeSketch,
  applyRosterCsv,
  assignGroup as opAssignGroup,
  deleteGroup as opDeleteGroup,
  updateGroup as opUpdateGroup,
  updatePerformer as opUpdatePerformer,
  addProp as opAddProp,
  deleteProp as opDeleteProp,
  moveProp as opMoveProp,
  updateProp as opUpdateProp,
  newId,
  type DrillSet,
  type PasteResult,
  type PerformerGroup,
  type SetClip,
  type SketchKind,
  type PerformerPatch,
  type RosterImportResult,
  type Point,
  type Prop,
  type PropPlacement,
  type PropShape,
  type Show,
} from "../core";

import { notify } from "./slots/notice";
import { isEditingLocked } from "./slots/playback";

const HISTORY_LIMIT = 200;

/** Aksi yang mengubah dokumen: diabaikan saat playback berjalan/dijeda (editor read-only). */
const MUTATING = [
  "undo", "redo", "beginGesture", "addPerformerAt", "addPerformersAt", "addCheckpoint", "drawCheckpointPath", "setMoveWindow", "staggerMoves", "updateCheckpoint", "removeCheckpoint", "clearCheckpoints", "moveSelected", "deleteSelected",
  "addSet", "duplicateSet", "deleteSet", "renameSet", "setDuration", "renameShow", "patchShow",
  "addProp", "updateProp", "moveProp", "deleteProp",
  "updatePerformer", "addGroup", "updateGroup", "deleteGroup", "assignGroup", "importRoster", "setSetNotes", "addSketch", "deleteSketch", "pasteSets",
] as const;

function lockMutations(actions: EditorState): EditorState {
  const out = { ...actions } as Record<string, unknown>;
  for (const name of MUTATING) {
    const fn = out[name] as (...a: unknown[]) => void;
    out[name] = (...a: unknown[]) => {
      if (isEditingLocked()) return;
      fn(...a);
    };
  }
  return out as unknown as EditorState;
}

interface EditorState {
  show: Show;
  savedShow: Show;
  filePath: string | null;
  past: Show[];
  future: Show[];
  currentSetId: string;
  selection: string[];
  /** Snapshot awal gesture (drag) yang sedang berjalan. */
  gestureBase: Show | null;

  // dokumen
  loadShow(show: Show, path: string | null): void;
  newShow(): void;
  markSaved(path: string): void;
  // history
  undo(): void;
  redo(): void;
  // gesture
  beginGesture(): void;
  endGesture(): void;
  // edit
  addPerformerAt(at: Point): void;
  /** Tambah banyak performer sekaligus (satu undo); opsional langsung ke grup. Maksimal 25. */
  addPerformersAt(points: Point[], groupId?: string | null): void;
  /** Tambah checkpoint di titik `at` untuk performer terpilih pada transisi set aktif → set berikutnya. */
  addCheckpoint(at: Point): void;
  /** Terapkan jalur gambar tangan (yard) ke performer terpilih pada transisi set aktif. */
  drawCheckpointPath(points: Point[]): void;
  /** Mulai gerak / tiba (offset count dari awal set aktif) untuk performer terpilih. */
  setMoveWindow(start: number, end: number): void;
  /** Performer terpilih berangkat berselang `gap` count (urut roster). */
  staggerMoves(gap: number): void;
  updateCheckpoint(performerId: string, checkpointId: string, patch: { x?: number; y?: number; count?: number }): void;
  removeCheckpoint(performerId: string, checkpointId: string): void;
  /** Hapus semua checkpoint performer terpilih pada transisi set aktif. */
  clearCheckpoints(): void;
  moveSelected(deltas: Record<string, Point>): void;
  deleteSelected(): void;
  addSet(): void;
  duplicateSet(): void;
  deleteSet(id: string): void;
  renameSet(id: string, name: string): void;
  setDuration(id: string, counts: number): void;
  // view
  selectSet(id: string): void;
  setSelection(ids: string[]): void;
  renameShow(name: string): void;
  /** Ubah field Show tingkat atas (audio, validation, tempoMap, ...) dengan satu entri undo. Tidak boleh mengubah performers/sets. */
  patchShow(patch: Partial<Omit<Show, "performers" | "groups" | "sets" | "props">>): void;
  // properti panggung (D37)
  /** Tambah properti di tengah area kerja pada set aktif (dan sesudahnya); mengembalikan id-nya. */
  addProp(shape: PropShape): string | null;
  updateProp(id: string, patch: Partial<Omit<Prop, "id">>): void;
  /** Pindah/putar properti pada set aktif (satu entri undo). */
  moveProp(id: string, patch: Partial<PropPlacement>): void;
  deleteProp(id: string): void;
  // roster dan grup (D38)
  updatePerformer(id: string, patch: PerformerPatch): void;
  addGroup(name: string): string;
  updateGroup(id: string, patch: Partial<Pick<PerformerGroup, "name" | "color" | "shape">>): void;
  deleteGroup(id: string): void;
  /** Masukkan performer ke grup (null = lepas dari grup). */
  assignGroup(ids: string[], groupId: string | null): void;
  /** Terapkan CSV daftar performer; mengembalikan ringkasan (satu entri undo). */
  importRoster(csv: string): RosterImportResult;
  setSetNotes(id: string, notes: string): void;
  /** Tambah sketsa di set aktif; mengembalikan id, atau null jika terlalu pendek. */
  addSketch(kind: SketchKind, points: Point[]): string | null;
  deleteSketch(id: string): void;
  /** Tempel set dari clipboard setelah set aktif (satu entri undo); set pertama yang ditempel jadi aktif. */
  pasteSets(clip: SetClip): PasteResult;
}

function pushHistory(s: EditorState, next: Show): Partial<EditorState> {
  if (next === s.show) return {};
  return { show: next, past: [...s.past, s.show].slice(-HISTORY_LIMIT), future: [] };
}

function fresh(show: Show, path: string | null): Partial<EditorState> {
  return {
    show,
    savedShow: show,
    filePath: path,
    past: [],
    future: [],
    gestureBase: null,
    currentSetId: show.sets[0].id,
    selection: [],
  };
}

const initial = createEmptyShow();

export const useEditor = create<EditorState>((set) => lockMutations({
  show: initial,
  savedShow: initial,
  filePath: null,
  past: [],
  future: [],
  currentSetId: initial.sets[0].id,
  selection: [],
  gestureBase: null,

  loadShow: (show, path) => set(fresh(show, path)),
  newShow: () => set(fresh(createEmptyShow(), null)),
  markSaved: (path) => set((s) => ({ savedShow: s.show, filePath: path })),

  undo: () =>
    set((s) => {
      const prev = s.past[s.past.length - 1];
      if (!prev) return {};
      return { show: prev, past: s.past.slice(0, -1), future: [s.show, ...s.future], ...fixRefs(prev, s) };
    }),
  redo: () =>
    set((s) => {
      const [next, ...rest] = s.future;
      if (!next) return {};
      return { show: next, past: [...s.past, s.show], future: rest, ...fixRefs(next, s) };
    }),

  beginGesture: () => set((s) => ({ gestureBase: s.show })),
  endGesture: () =>
    set((s) => {
      const base = s.gestureBase;
      if (!base || base === s.show) return { gestureBase: null };
      return { gestureBase: null, past: [...s.past, base].slice(-HISTORY_LIMIT), future: [] };
    }),

  addPerformerAt: (at) =>
    set((s) => {
      const next = opAddPerformer(s.show, s.currentSetId, at);
      const added = next.performers[next.performers.length - 1];
      return { ...pushHistory(s, next), selection: [added.id] };
    }),

  addPerformersAt: (points, groupId = null) =>
    set((s) => {
      if (points.length === 0) return {};
      const r = opAddPerformersAt(s.show, s.currentSetId, points, groupId);
      return { ...pushHistory(s, r.show), selection: r.ids };
    }),

  addCheckpoint: (at) =>
    set((s) => {
      if (s.selection.length === 0) {
        notify("Pilih performer dulu, lalu klik titik checkpoint.");
        return {};
      }
      const r = opAddCheckpointAt(s.show, s.currentSetId, s.selection, at, () => newId("cp"));
      if (r.added === 0) {
        notify(transitionOf(s.show, s.currentSetId) ? "Checkpoint tidak bisa ditambah: tidak ada ruang count (durasi terlalu pendek) atau performer tidak ada di set berikutnya." : "Set terakhir tidak punya transisi, jadi tidak bisa diberi checkpoint.");
        return {};
      }
      if (r.skipped > 0) notify(`${r.added} performer diberi checkpoint, ${r.skipped} dilewati.`);
      return pushHistory(s, r.show);
    }),
  drawCheckpointPath: (points) =>
    set((s) => {
      if (s.selection.length === 0) {
        notify("Pilih performer dulu, lalu gambar jalurnya di kanvas.");
        return {};
      }
      const r = opApplyDrawnPath(s.show, s.currentSetId, s.selection, points, () => newId("cp"));
      if (r.changed === 0) {
        notify(transitionOf(s.show, s.currentSetId) ? "Jalur tidak bisa dipakai: count terlalu sedikit untuk belokannya. Perpanjang durasi set atau gambar lebih sederhana." : "Set terakhir tidak punya transisi, jadi tidak bisa diberi jalur.");
        return {};
      }
      if (r.failed > 0) notify(`${r.changed} performer diberi jalur, ${r.failed} gagal (count tidak cukup).`);
      return pushHistory(s, r.show);
    }),
  setMoveWindow: (start, end) =>
    set((s) => {
      const r = opSetMoveWindow(s.show, s.currentSetId, s.selection, start, end, () => newId("cp"));
      if (r.changed === 0) {
        notify("Waktu gerak tidak sah: harus bilangan bulat di dalam set, mulai sebelum tiba, dan muat untuk checkpoint yang ada.");
        return {};
      }
      if (r.failed > 0) notify(`${r.changed} performer diubah, ${r.failed} gagal (checkpoint tidak muat).`);
      return pushHistory(s, r.show);
    }),
  staggerMoves: (gap) =>
    set((s) => {
      const r = opStaggerMoves(s.show, s.currentSetId, s.selection, gap, () => newId("cp"));
      if (!r) {
        notify("Jalan berurutan tidak muat: selisih count dikali jumlah performer melebihi durasi set.");
        return {};
      }
      return pushHistory(s, r.show);
    }),
  updateCheckpoint: (pid, cid, patch) =>
    set((s) => {
      const next = updateCheckpointOf(s.show, s.currentSetId, pid, cid, patch);
      if (next === s.show) {
        if (patch.count !== undefined) notify("Count tidak sah: harus bilangan bulat di dalam transisi dan belum dipakai checkpoint lain.");
        return {};
      }
      return pushHistory(s, next);
    }),
  removeCheckpoint: (pid, cid) => set((s) => {
    const next = removeCheckpointOf(s.show, s.currentSetId, pid, cid);
    return next === s.show ? {} : pushHistory(s, next);
  }),
  clearCheckpoints: () => set((s) => {
    const next = clearCheckpointsOf(s.show, s.currentSetId, s.selection);
    return next === s.show ? {} : pushHistory(s, next);
  }),

  // Dipakai saat drag: update transient (tanpa history); history dicatat endGesture().
  moveSelected: (deltas) =>
    set((s) => {
      const cur = s.show.sets.find((x) => x.id === s.currentSetId)!;
      const moves: Record<string, Point> = {};
      for (const [id, d] of Object.entries(deltas)) {
        const p = cur.positions[id];
        if (p) moves[id] = { x: p.x + d.x, y: p.y + d.y };
      }
      const next = opMovePerformers(s.show, s.currentSetId, moves);
      return s.gestureBase ? { show: next } : pushHistory(s, next);
    }),

  deleteSelected: () =>
    set((s) => (s.selection.length ? { ...pushHistory(s, opDeletePerformers(s.show, s.selection)), selection: [] } : {})),

  addSet: () =>
    set((s) => {
      const id = `set-${Date.now().toString(36)}`;
      return { ...pushHistory(s, opAddSet(s.show, s.currentSetId, id)), currentSetId: id };
    }),
  duplicateSet: () =>
    set((s) => {
      const id = `set-${Date.now().toString(36)}`;
      return { ...pushHistory(s, opDuplicateSet(s.show, s.currentSetId, id)), currentSetId: id };
    }),
  deleteSet: (id) =>
    set((s) => {
      const next = opDeleteSet(s.show, id);
      if (next === s.show) return {};
      const idx = s.show.sets.findIndex((x) => x.id === id);
      const fallback = next.sets[Math.max(0, idx - 1)].id;
      return { ...pushHistory(s, next), currentSetId: s.currentSetId === id ? fallback : s.currentSetId };
    }),
  renameSet: (id, name) => set((s) => pushHistory(s, opUpdateSet(s.show, id, { name }))),
  setDuration: (id, counts) =>
    set((s) => (counts >= 1 ? pushHistory(s, opUpdateSet(s.show, id, { durationCounts: Math.round(counts) })) : {})),

  selectSet: (id) => set({ currentSetId: id }),
  setSelection: (ids) => set({ selection: ids }),
  renameShow: (name) => set((s) => pushHistory(s, { ...s.show, name })),
  addProp: (shape) => {
    const id = newId("prop");
    set((s) => pushHistory(s, opAddProp(s.show, s.currentSetId, s.show.field, shape, id)));
    return id;
  },
  updateProp: (id, patch) => set((s) => pushHistory(s, opUpdateProp(s.show, id, patch))),
  moveProp: (id, patch) => set((s) => pushHistory(s, opMoveProp(s.show, s.currentSetId, id, patch))),
  deleteProp: (id) => set((s) => pushHistory(s, opDeleteProp(s.show, id))),

  updatePerformer: (id, patch) => set((s) => pushHistory(s, opUpdatePerformer(s.show, id, patch))),
  addGroup: (name) => {
    const id = newId("grp");
    set((s) => pushHistory(s, opAddGroup(s.show, name, id)));
    return id;
  },
  updateGroup: (id, patch) => set((s) => pushHistory(s, opUpdateGroup(s.show, id, patch))),
  deleteGroup: (id) => set((s) => pushHistory(s, opDeleteGroup(s.show, id))),
  assignGroup: (ids, groupId) => set((s) => pushHistory(s, opAssignGroup(s.show, ids, groupId))),
  importRoster: (csv) => {
    const res = applyRosterCsv(useEditor.getState().show, csv);
    set((s) => pushHistory(s, res.show));
    return res;
  },
  setSetNotes: (id, notes) => set((s) => pushHistory(s, opUpdateSet(s.show, id, { notes }))),

  addSketch: (kind, points) => {
    const sk = makeSketch(kind, points, newId("sk"));
    if (!sk) return null;
    set((s) => pushHistory(s, { ...s.show, sets: s.show.sets.map((x) => (x.id === s.currentSetId ? addSketchTo(x, sk) : x)) }));
    return sk.id;
  },
  deleteSketch: (id) =>
    set((s) => pushHistory(s, { ...s.show, sets: s.show.sets.map((x) => (x.id === s.currentSetId ? removeSketchFrom(x, id) : x)) })),

  pasteSets: (clip) => {
    const s0 = useEditor.getState();
    const res = opPasteSets(s0.show, s0.currentSetId, clip);
    if (res.show === s0.show) return res;
    set((s) => ({ ...pushHistory(s, res.show), currentSetId: res.insertedSetIds[0] ?? s.currentSetId }));
    return res;
  },

  patchShow: (patch) => set((s) => pushHistory(s, { ...s.show, ...patch })),
}));

/** Setelah undo/redo: pastikan set aktif & seleksi masih valid. */
function fixRefs(show: Show, s: EditorState): Partial<EditorState> {
  const ids = new Set(show.performers.map((p) => p.id));
  return {
    currentSetId: show.sets.some((x) => x.id === s.currentSetId) ? s.currentSetId : show.sets[0].id,
    selection: s.selection.filter((id) => ids.has(id)),
  };
}

export const selectIsDirty = (s: EditorState): boolean => s.show !== s.savedShow;
export const selectCurrentSet = (s: EditorState): DrillSet =>
  s.show.sets.find((x) => x.id === s.currentSetId) ?? s.show.sets[0];
