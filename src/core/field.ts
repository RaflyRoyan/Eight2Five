import type { FieldConfig, FieldType, HashStandard, LengthUnit, TeamArea } from "./model";

export type { HashStandard };

export interface FieldSpec {
  /** Panjang (sumbu x) dalam yard, termasuk end zone. */
  width: number;
  /** Lebar (sumbu y) dalam yard. */
  height: number;
}

/** Lapangan football: 120 yd (termasuk 2 end zone 10 yd) x 160 ft. */
export const FOOTBALL: FieldSpec = { width: 120, height: 160 / 3 };
/** Lantai indoor/guard standar: 90 ft x 60 ft. */
export const INDOOR: FieldSpec = { width: 30, height: 20 };

/** x goal line kiri dan kanan pada lapangan football. */
export const GOAL_LINE_LEFT = 10;
export const GOAL_LINE_RIGHT = 110;

/** Jarak hash dari sideline terdekat dalam yard. */
export const HASH_FROM_SIDELINE: Record<HashStandard, number> = {
  college: 60 / 3, // 60 ft
  highschool: 160 / 9, // 53 ft 4 in
  nfl: 70.75 / 3, // 70 ft 9 in
};
export const DEFAULT_HASH_STANDARD: HashStandard = "college";

export function hashYards(standard: HashStandard = DEFAULT_HASH_STANDARD): { front: number; back: number } {
  const d = HASH_FROM_SIDELINE[standard];
  return { front: d, back: FOOTBALL.height - d };
}

/** Kompatibilitas: hash college. */
export const FRONT_HASH_Y = hashYards("college").front;
export const BACK_HASH_Y = hashYards("college").back;

/** 8-to-5: 8 step per 5 yard. */
export const STEPS_PER_5_YARDS = 8;
export const YARDS_PER_STEP = 5 / STEPS_PER_5_YARDS;

/** Jenis lapangan saja, atau konfigurasi lengkap (FieldConfig). Fungsi geometri menerima keduanya. */
export type FieldRef = FieldType | FieldConfig;

export const fieldKind = (ref: FieldRef): FieldType => (typeof ref === "string" ? ref : ref.kind);

export function getFieldSpec(ref: FieldRef): FieldSpec {
  if (typeof ref !== "string") return { width: ref.width, height: ref.height };
  return ref === "indoor" ? INDOOR : FOOTBALL;
}

/** Area kerja tim (yard): area tim bila ada, kalau tidak seluruh lapangan. Dipakai validasi batas dan notasi non-football. */
export function fieldBounds(ref: FieldRef): TeamArea {
  if (typeof ref !== "string" && ref.teamArea) return ref.teamArea;
  const { width, height } = getFieldSpec(ref);
  return { x: 0, y: 0, width, height };
}

/** Konfigurasi bawaan tiap jenis lapangan. "custom" mulai dari ukuran football agar tidak melompat. */
export function presetField(kind: FieldType): FieldConfig {
  const spec = kind === "indoor" ? INDOOR : FOOTBALL;
  return { kind, width: spec.width, height: spec.height, unit: "yard", teamArea: null, guides: null };
}

/** Kunci stabil untuk cache (validasi). */
export function fieldKey(ref: FieldRef): string {
  if (typeof ref === "string") return ref;
  const a = ref.teamArea;
  const g = ref.guides;
  return [ref.kind, ref.width, ref.height, a ? `${a.x},${a.y},${a.width},${a.height}` : "-", g ? `${g.count},${g.spacing}` : "-"].join("|");
}

// ---- satuan panjang ----
export const YARDS_PER_METER = 1 / 0.9144;
export const toYards = (v: number, unit: LengthUnit): number => (unit === "meter" ? v * YARDS_PER_METER : v);
export const fromYards = (yd: number, unit: LengthUnit): number => (unit === "meter" ? yd / YARDS_PER_METER : yd);
export const unitLabel = (unit: LengthUnit): string => (unit === "meter" ? "m" : "yd");

export const yardsToSteps = (yards: number): number => yards / YARDS_PER_STEP;
export const stepsToYards = (steps: number): number => steps * YARDS_PER_STEP;
