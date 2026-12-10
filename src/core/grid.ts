import { getFieldSpec, YARDS_PER_STEP, type FieldRef } from "./field";

/** Tingkat garis grid: tiap 1 step (minor), 4 step (medium), 8 step = 5 yard (major). */
export type GridLevel = "minor" | "medium" | "major";

export interface GridLine {
  /** "x" = garis vertikal di x yard; "y" = garis horizontal di y yard. */
  axis: "x" | "y";
  /** Posisi dalam yard dari tepi kiri/depan lapangan. */
  at: number;
  level: GridLevel;
}

export const MEDIUM_EVERY_STEPS = 4;
export const MAJOR_EVERY_STEPS = 8;

const levelOf = (i: number): GridLevel =>
  i % MAJOR_EVERY_STEPS === 0 ? "major" : i % MEDIUM_EVERY_STEPS === 0 ? "medium" : "minor";

/**
 * Garis grid 8-to-5 untuk satu lapangan, dihitung dari tepi kiri (x) dan sideline depan (y).
 * Goal line kiri football (x=10) = 16 step, jadi garis major pada x selalu jatuh di garis yard.
 * Tepi lapangan (i=0 dan sisi jauh) tidak disertakan: sudah digambar sebagai batas.
 */
export function gridLines(fieldType: FieldRef, everySteps = 1): GridLine[] {
  const n = Math.max(1, Math.round(everySteps));
  const { width, height } = getFieldSpec(fieldType);
  const lines: GridLine[] = [];
  for (let i = n; i * YARDS_PER_STEP < width - 1e-9; i += n) lines.push({ axis: "x", at: i * YARDS_PER_STEP, level: levelOf(i) });
  for (let i = n; i * YARDS_PER_STEP < height - 1e-9; i += n) lines.push({ axis: "y", at: i * YARDS_PER_STEP, level: levelOf(i) });
  return lines;
}

/** Ambang kerapatan: pixel layar per step agar garis tingkat itu masih terbaca (major selalu tampil). */
export const GRID_MIN_PX_PER_STEP: Record<GridLevel, number> = { minor: 5, medium: 2.5, major: 0 };

export function visibleGridLevels(pxPerStep: number): Record<GridLevel, boolean> {
  return {
    minor: pxPerStep >= GRID_MIN_PX_PER_STEP.minor,
    medium: pxPerStep >= GRID_MIN_PX_PER_STEP.medium,
    major: true,
  };
}

/** Tempel titik (yard) ke kelipatan `steps` step terdekat dari tepi kiri/depan lapangan. steps <= 0 = tanpa snap. */
export function snapToStep(p: { x: number; y: number }, steps: number): { x: number; y: number } {
  if (!(steps > 0)) return { x: p.x, y: p.y };
  const q = steps * YARDS_PER_STEP;
  return { x: Math.round(p.x / q) * q, y: Math.round(p.y / q) * q };
}
