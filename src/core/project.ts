import { CURRENT_VERSION, type DrillFile, type Show } from "./model";

/** Versi terlama yang masih bisa dimigrasi. */
export const MIN_SUPPORTED_VERSION = 1;

export const FILE_EXTENSION = "drill";

export function createEmptyShow(name = "Untitled Show"): Show {
  return {
    name,
    tempo: 120,
    timeSignature: { beats: 4, unit: 4 },
    fieldType: "football",
    performers: [],
    sets: [{ id: "set-1", name: "Set 1", startCount: 0, durationCounts: 8, positions: {} }],
  };
}

export function serializeShow(show: Show): string {
  const file: DrillFile = { version: CURRENT_VERSION, show };
  return JSON.stringify(file, null, 2);
}

/** Migrasi bertahap: tiap versi lama → versi berikutnya. Saat ada v2, tambah case di sini. */
function migrate(file: { version: number; show: unknown }): { version: number; show: unknown } {
  const f = file;
  // contoh: if (f.version === 1) { f = { version: 2, show: upgradeV1(f.show) }; }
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
