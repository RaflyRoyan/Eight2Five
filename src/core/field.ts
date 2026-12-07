import type { FieldType } from "./model";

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
/** Hash mark (standar college: 60 ft dari sideline). */
export const FRONT_HASH_Y = 20;
export const BACK_HASH_Y = FOOTBALL.height - 20;

/** 8-to-5: 8 step per 5 yard. */
export const STEPS_PER_5_YARDS = 8;
export const YARDS_PER_STEP = 5 / STEPS_PER_5_YARDS;

export function getFieldSpec(type: FieldType): FieldSpec {
  return type === "football" ? FOOTBALL : INDOOR;
}

export const yardsToSteps = (yards: number): number => yards / YARDS_PER_STEP;
export const stepsToYards = (steps: number): number => steps * YARDS_PER_STEP;
