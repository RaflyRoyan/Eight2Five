import { CURRENT_VERSION, DEFAULT_VALIDATION, type DrillFile, type Show } from "./model";

/** Versi terlama yang masih bisa dimigrasi. */
export const MIN_SUPPORTED_VERSION = 1;

export const FILE_EXTENSION = "drill";

export function createEmptyShow(name = "Untitled Show"): Show {
  return {
    name,
    tempo: 120,
    timeSignature: { beats: 4, unit: 4 },
    tempoMap: [],
    rehearsalMarks: [],
    fieldType: "football",
    hashStandard: "college",
    performers: [],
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

/** Migrasi bertahap: tiap versi lama → versi berikutnya. Saat ada v3, tambah langkah di sini. */
function migrate(file: { version: number; show: unknown }): { version: number; show: unknown } {
  let f = file;
  if (f.version === 1) f = { version: 2, show: v1ToV2(f.show) };
  return f;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function assertShow(s: unknown): asserts s is Show {
  if (!isObject(s)) throw new Error("Format file tidak valid: 'show' hilang");
  if (typeof s.name !== "string") throw new Error("Format file tidak valid: name");
  if (typeof s.tempo !== "number") throw new Error("Format file tidak valid: tempo");
  if (!isObject(s.timeSignature)) throw new Error("Format file tidak valid: timeSignature");
  if (s.fieldType !== "football" && s.fieldType !== "indoor") throw new Error("Format file tidak valid: fieldType");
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
  if (!Array.isArray(s.sets) || s.sets.length === 0) throw new Error("Format file tidak valid: sets");
  for (const p of s.performers) {
    if (!isObject(p) || typeof p.id !== "string" || typeof p.label !== "string" || typeof p.color !== "string") {
      throw new Error("Format file tidak valid: performer");
    }
  }
  for (const set of s.sets) {
    if (!isObject(set) || typeof set.id !== "string" || typeof set.name !== "string" || !isObject(set.positions)) {
      throw new Error("Format file tidak valid: set");
    }
    if (!Number.isFinite(set.startCount) || !Number.isFinite(set.durationCounts)) {
      throw new Error("Format file tidak valid: startCount/durationCounts set");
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
