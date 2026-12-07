import {
  BACK_HASH_Y,
  FOOTBALL,
  FRONT_HASH_Y,
  GOAL_LINE_LEFT,
  GOAL_LINE_RIGHT,
  yardsToSteps,
} from "./field";
import type { FieldType, Point } from "./model";

export interface Notation {
  /** Contoh: "2 steps inside 35 yard line (Side 1)" */
  x: string;
  /** Contoh: "3 steps behind front hash" */
  y: string;
}

const CENTER_X = (GOAL_LINE_LEFT + GOAL_LINE_RIGHT) / 2;

/** Bulatkan ke 0.5 step terdekat (konvensi notasi koordinat). */
export function roundSteps(steps: number): number {
  return Math.round(steps * 2) / 2;
}

function fmtSteps(n: number): string {
  return `${n} ${n === 1 ? "step" : "steps"}`;
}

/** Label yard line (0..50..0) untuk garis ke-k dari goal line kiri (k = 0..20). */
function yardLineLabel(k: number): number {
  return Math.min(k * 5, 100 - k * 5);
}

function horizontalFootball(x: number): string {
  const q = (x - GOAL_LINE_LEFT) / 5;
  // Tepat di tengah dua yard line: pilih garis yang lebih dekat ke goal line (simetris untuk Side 1 & 2).
  const isTie = Math.abs(q - Math.floor(q) - 0.5) < 1e-9;
  const kRaw = isTie ? (x < CENTER_X ? Math.floor(q) : Math.ceil(q)) : Math.round(q);
  const k = Math.min(20, Math.max(0, kRaw));
  const lineX = GOAL_LINE_LEFT + k * 5;
  const label = yardLineLabel(k);
  const side = x < CENTER_X || (x === CENTER_X && k < 10) ? 1 : 2;
  const offset = roundSteps(yardsToSteps(x - lineX));
  if (offset === 0) return label === 50 ? "On 50 yard line" : `On ${label} yard line (Side ${side})`;
  // "inside" = ke arah tengah lapangan, "outside" = ke arah goal line/end zone.
  const towardCenter = side === 1 ? offset > 0 : offset < 0;
  return `${fmtSteps(Math.abs(offset))} ${towardCenter ? "inside" : "outside"} ${label} yard line (Side ${side})`;
}

const Y_REFS: { y: number; name: string }[] = [
  { y: 0, name: "front side line" },
  { y: FRONT_HASH_Y, name: "front hash" },
  { y: BACK_HASH_Y, name: "back hash" },
  { y: FOOTBALL.height, name: "back side line" },
];

function verticalFootball(y: number): string {
  const ref = Y_REFS.reduce((best, r) => (Math.abs(y - r.y) < Math.abs(y - best.y) ? r : best));
  const offset = roundSteps(yardsToSteps(y - ref.y));
  if (offset === 0) return `On ${ref.name}`;
  return `${fmtSteps(Math.abs(offset))} ${offset > 0 ? "behind" : "in front of"} ${ref.name}`;
}

/** Konversi koordinat lapangan (yard) ke notasi marching, step size 8-to-5. */
export function toNotation(p: Point, fieldType: FieldType = "football"): Notation {
  if (fieldType === "football") {
    return { x: horizontalFootball(p.x), y: verticalFootball(p.y) };
  }
  // Indoor: relatif ke tepi kiri dan depan lantai.
  const sx = roundSteps(yardsToSteps(p.x));
  const sy = roundSteps(yardsToSteps(p.y));
  return {
    x: sx === 0 ? "On left edge" : `${fmtSteps(sx)} from left edge`,
    y: sy === 0 ? "On front edge" : `${fmtSteps(sy)} behind front edge`,
  };
}

export function formatNotation(n: Notation): string {
  return `${n.x}, ${n.y}`;
}
