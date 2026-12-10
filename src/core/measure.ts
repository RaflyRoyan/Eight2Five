import { YARDS_PER_STEP } from "./field";
import type { Point } from "./model";

export interface Measurement {
  yards: number;
  steps: number;
  dx: number;
  dy: number;
  /** Sudut 0-360, 0 = sepanjang lapangan ke kanan (x+), berlawanan jarum jam. */
  angleDeg: number;
  /** "horizontal"/"vertical" bila garis lurus sejajar sumbu lapangan (toleransi 0.01 yd), selain itu null. */
  straight: "horizontal" | "vertical" | null;
}

const TOL = 0.01;

export function measureBetween(a: Point, b: Point): Measurement {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const yards = Math.hypot(dx, dy);
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle < 0) angle += 360;
  const straight = yards === 0 ? null : Math.abs(dy) <= TOL ? "horizontal" : Math.abs(dx) <= TOL ? "vertical" : null;
  return { yards, steps: yards / YARDS_PER_STEP, dx, dy, angleDeg: angle, straight };
}

export function formatMeasurement(m: Measurement): string {
  const lurus = m.straight ? ` · lurus ${m.straight === "horizontal" ? "horizontal" : "vertikal"}` : "";
  return `${m.yards.toFixed(2)} yd · ${m.steps.toFixed(1)} step · ${m.angleDeg.toFixed(1)}°${lurus}`;
}
