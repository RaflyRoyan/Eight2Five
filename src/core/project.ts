import { presetField } from "./field";
import { isPerformerShape } from "./performerShape";
import { CURRENT_VERSION, DEFAULT_VALIDATION, type DrillFile, type FieldConfig, type Show } from "./model";

/** Versi terlama yang masih bisa dimigrasi. */
export const MIN_SUPPORTED_VERSION = 1;

export const FILE_EXTENSION = "e2f";
/** Ekstensi lama (sebelum ganti nama jadi Eight2Five); masih bisa dibuka, tidak dipakai untuk menyimpan. */
export const LEGACY_FILE_EXTENSIONS = ["drill"] as const;

export function createEmptyShow(name = "Untitled Show"): Show {
  return {
    name,
    tempo: 120,
    timeSignature: { beats: 4, unit: 4 },
    tempoMap: [],
    rehearsalMarks: [],
    field: presetField("football"),
    hashStandard: "college",
    performers: [],
    groups: [],
    props: [],
    sets: [{ id: "set-1", name: "Set 1", startCount: 0, durationCounts: 8, positions: {} }],
    audio: null,
    validation: { ...DEFAULT_VALIDATION },
  };
}

export function serializeShow(show: Show): string {
  const file: DrillFile = { version: CURRENT_VERSION, show };
  return JSON.stringify(file, null, 2);
}

/** v1 → v2: tambah tempoMap, rehearsalMarks, hashStandard, audio, validation dengan default. */
function v1ToV2(show: unknown): unknown {
  if (!isObject(show)) return show; // biarkan validasi melaporkan
  return {
    ...show,
    tempoMap: [],
    rehearsalMarks: [],
    hashStandard: "college",
    audio: null,
    validation: { ...DEFAULT_VALIDATION },
  };
}

/** v2 → v3: fieldType → field (FieldConfig), tambah props dan propPlacements per set. */
function v2ToV3(show: unknown): unknown {
  if (!isObject(show)) return show;
  const { fieldType, ...rest } = show;
  if (fieldType !== "football" && fieldType !== "indoor") throw new Error("Format file tidak valid: fieldType");
  return {
    ...rest,
    field: presetField(fieldType),
    props: [],
    sets: Array.isArray(rest.sets) ? rest.sets.map((s) => (isObject(s) ? { ...s, propPlacements: {} } : s)) : rest.sets,
  };
}

/** v3 → v4: tambah groups (kosong); name/groupId/notes opsional. */
function v3ToV4(show: unknown): unknown {
  if (!isObject(show)) return show;
  return { ...show, groups: [] };
}

/** v4 → v5: grup boleh punya bentuk (opsional); data lama sah apa adanya. */
function v4ToV5(show: unknown): unknown {
  return show;
}

/** v5 → v6: set boleh punya checkpoint (opsional); data lama sah apa adanya. */
function v5ToV6(show: unknown): unknown {
  return show;
}

/** Migrasi bertahap: tiap versi lama → versi berikutnya. */
function migrate(file: { version: number; show: unknown }): { version: number; show: unknown } {
  let f = file;
  if (f.version === 1) f = { version: 2, show: v1ToV2(f.show) };
  if (f.version === 2) f = { version: 3, show: v2ToV3(f.show) };
  if (f.version === 3) f = { version: 4, show: v3ToV4(f.show) };
  if (f.version === 4) f = { version: 5, show: v4ToV5(f.show) };
  if (f.version === 5) f = { version: 6, show: v5ToV6(f.show) };
  return f;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Ukuran lapangan wajib masuk akal (positif, terbatas); area tim dan garis opsional tapi harus utuh. */
function assertField(f: unknown): asserts f is FieldConfig {
  if (!isObject(f)) throw new Error("Format file tidak valid: field");
  if (f.kind !== "football" && f.kind !== "indoor" && f.kind !== "custom") throw new Error("Format file tidak valid: field.kind");
  const ok = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0;
  if (!ok(f.width) || !ok(f.height)) throw new Error("Format file tidak valid: ukuran field");
  if (f.unit !== "yard" && f.unit !== "meter") throw new Error("Format file tidak valid: field.unit");
  if (f.teamArea !== null) {
    const a = f.teamArea;
    if (!isObject(a) || !Number.isFinite(a.x) || !Number.isFinite(a.y) || !ok(a.width) || !ok(a.height)) throw new Error("Format file tidak valid: field.teamArea");
  }
  if (f.guides !== null) {
    const g = f.guides;
    if (!isObject(g) || !Number.isInteger(g.count) || (g.count as number) < 0 || !ok(g.spacing)) throw new Error("Format file tidak valid: field.guides");
  }
}

function assertShow(s: unknown): asserts s is Show {
  if (!isObject(s)) throw new Error("Format file tidak valid: 'show' hilang");
  if (typeof s.name !== "string") throw new Error("Format file tidak valid: name");
  if (typeof s.tempo !== "number") throw new Error("Format file tidak valid: tempo");
  if (!isObject(s.timeSignature)) throw new Error("Format file tidak valid: timeSignature");
  assertField(s.field);
  if (s.hashStandard !== "college" && s.hashStandard !== "highschool" && s.hashStandard !== "nfl") {
    throw new Error("Format file tidak valid: hashStandard");
  }
  if (!Array.isArray(s.tempoMap) || s.tempoMap.some((t) => !isObject(t) || !Number.isFinite(t.count) || !Number.isFinite(t.bpm) || (t.bpm as number) <= 0)) {
    throw new Error("Format file tidak valid: tempoMap");
  }
  if (!Array.isArray(s.rehearsalMarks) || s.rehearsalMarks.some((m) => !isObject(m) || typeof m.id !== "string" || typeof m.name !== "string" || !Number.isFinite(m.count))) {
    throw new Error("Format file tidak valid: rehearsalMarks");
  }
  if (s.audio !== null) {
    const a = s.audio;
    if (!isObject(a) || typeof a.fileName !== "string" || !Number.isFinite(a.offsetSeconds)) throw new Error("Format file tidak valid: audio");
  }
  const v = s.validation;
  if (!isObject(v) || !Number.isFinite(v.minDistanceYards) || !Number.isFinite(v.minStepsToFive) || typeof v.checkBounds !== "boolean") {
    throw new Error("Format file tidak valid: validation");
  }
  if (!Array.isArray(s.performers)) throw new Error("Format file tidak valid: performers");
  if (!Array.isArray(s.props)) throw new Error("Format file tidak valid: props");
  for (const p of s.props) {
    const okSize = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0;
    if (!isObject(p) || typeof p.id !== "string" || typeof p.label !== "string" || typeof p.color !== "string" || !["rect", "square", "circle"].includes(p.shape as string) || !okSize(p.width) || !okSize(p.height)) {
      throw new Error("Format file tidak valid: props (properti)");
    }
  }
  if (!Array.isArray(s.sets) || s.sets.length === 0) throw new Error("Format file tidak valid: sets");
  if (!Array.isArray(s.groups)) throw new Error("Format file tidak valid: groups");
  for (const g of s.groups) {
    if (!isObject(g) || typeof g.id !== "string" || typeof g.name !== "string" || typeof g.color !== "string") throw new Error("Format file tidak valid: grup");
    if (g.shape !== undefined && !isPerformerShape(g.shape)) throw new Error("Format file tidak valid: grup (bentuk)");
  }
  const groupIds = new Set((s.groups as Array<{ id: string }>).map((g) => g.id));
  for (const p of s.performers) {
    if (!isObject(p) || typeof p.id !== "string" || typeof p.label !== "string" || typeof p.color !== "string") {
      throw new Error("Format file tidak valid: performer");
    }
    if ((p.name !== undefined && typeof p.name !== "string") || (p.instrument !== undefined && typeof p.instrument !== "string")) throw new Error("Format file tidak valid: performer (nama/instrumen)");
    if (p.groupId !== undefined && (typeof p.groupId !== "string" || !groupIds.has(p.groupId))) throw new Error("Format file tidak valid: performer (grup tidak dikenal)");
  }
  for (const set of s.sets) {
    if (!isObject(set) || typeof set.id !== "string" || typeof set.name !== "string" || !isObject(set.positions)) {
      throw new Error("Format file tidak valid: set");
    }
    if (!Number.isFinite(set.startCount) || !Number.isFinite(set.durationCounts)) {
      throw new Error("Format file tidak valid: startCount/durationCounts set");
    }
    if (set.sketches !== undefined) {
      if (!Array.isArray(set.sketches)) throw new Error("Format file tidak valid: sketches");
      for (const sk of set.sketches) {
        const okPts = isObject(sk) && Array.isArray(sk.points) && sk.points.length >= 2 && sk.points.every((q) => isObject(q) && Number.isFinite(q.x) && Number.isFinite(q.y));
        if (!isObject(sk) || typeof sk.id !== "string" || !["line", "free", "circle"].includes(sk.kind as string) || !okPts) throw new Error("Format file tidak valid: sketsa");
      }
    }
    if (set.checkpoints !== undefined) {
      if (!isObject(set.checkpoints)) throw new Error("Format file tidak valid: checkpoints");
      for (const list of Object.values(set.checkpoints)) {
        if (!Array.isArray(list)) throw new Error("Format file tidak valid: checkpoints (daftar)");
        for (const c of list) {
          if (!isObject(c) || typeof c.id !== "string" || !Number.isFinite(c.x) || !Number.isFinite(c.y) || !Number.isInteger(c.count)) throw new Error("Format file tidak valid: checkpoint");
        }
      }
    }
    if (set.notes !== undefined && typeof set.notes !== "string") throw new Error("Format file tidak valid: catatan set");
    if (set.propPlacements !== undefined) {
      if (!isObject(set.propPlacements)) throw new Error("Format file tidak valid: propPlacements");
      for (const pl of Object.values(set.propPlacements)) {
        if (!isObject(pl) || !Number.isFinite(pl.x) || !Number.isFinite(pl.y) || !Number.isFinite(pl.rotation)) throw new Error("Format file tidak valid: propPlacements bukan angka");
      }
    }
    for (const pt of Object.values(set.positions)) {
      if (!isObject(pt) || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
        throw new Error("Format file tidak valid: posisi bukan angka");
      }
    }
  }
}

export function parseShow(text: string): Show {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("File bukan JSON yang valid");
  }
  if (!isObject(raw) || typeof raw.version !== "number") throw new Error("Field 'version' hilang");
  if (!Number.isInteger(raw.version) || raw.version < MIN_SUPPORTED_VERSION) {
    throw new Error(`Versi file tidak didukung (v${String(raw.version)}); minimal v${MIN_SUPPORTED_VERSION}`);
  }
  if (raw.version > CURRENT_VERSION) {
    throw new Error(`File dibuat versi lebih baru (v${raw.version}); aplikasi mendukung sampai v${CURRENT_VERSION}`);
  }
  const migrated = migrate({ version: raw.version, show: raw.show });
  assertShow(migrated.show);
  return migrated.show;
}
