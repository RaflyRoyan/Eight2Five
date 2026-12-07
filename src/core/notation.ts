import {
  FOOTBALL,
  fieldBounds,
  fieldKind,
  type FieldRef,
  GOAL_LINE_LEFT,
  GOAL_LINE_RIGHT,
  hashYards,
  yardsToSteps,
  type HashStandard,
} from "./field";
import { guideLines } from "./guides";
import type { Point } from "./model";

export interface Notation {
  /** Contoh: "2 steps inside 35 yard line (Side 1)" */
  x: string;
  /** Contoh: "3 steps behind front hash" */
  y: string;
}

const CENTER_X = (GOAL_LINE_LEFT + GOAL_LINE_RIGHT) / 2;

export interface NotationOptions {
  /** Standar hash (default college). */
  hash?: HashStandard;
  /** Presisi pembulatan step: 0.5 (default) atau 1. */
  stepPrecision?: 0.5 | 1;
}

/** Bulatkan ke kelipatan presisi terdekat (default 0.5 step). */
export function roundSteps(steps: number, precision: 0.5 | 1 = 0.5): number {
  return Math.round(steps / precision) * precision;
}

function fmtSteps(n: number): string {
  return `${n} ${n === 1 ? "step" : "steps"}`;
}

/** Label yard line (0..50..0) untuk garis ke-k dari goal line kiri (k = 0..20). */
function yardLineLabel(k: number): number {
  return Math.min(k * 5, 100 - k * 5);
}

function horizontalFootball(x: number, precision: 0.5 | 1): string {
  const q = (x - GOAL_LINE_LEFT) / 5;
  // Tepat di tengah dua yard line: pilih garis yang lebih dekat ke goal line (simetris untuk Side 1 & 2).
  const isTie = Math.abs(q - Math.floor(q) - 0.5) < 1e-9;
  const kRaw = isTie ? (x < CENTER_X ? Math.floor(q) : Math.ceil(q)) : Math.round(q);
  const k = Math.min(20, Math.max(0, kRaw));
  const lineX = GOAL_LINE_LEFT + k * 5;
  const label = yardLineLabel(k);
  const side = x < CENTER_X || (x === CENTER_X && k < 10) ? 1 : 2;
  const offset = roundSteps(yardsToSteps(x - lineX), precision);
  if (offset === 0) return label === 50 ? "On 50 yard line" : `On ${label} yard line (Side ${side})`;
  // Garis 50: "inside/outside" tidak bermakna → "N steps Side X of 50 yard line".
  if (label === 50) return `${fmtSteps(Math.abs(offset))} Side ${side} of 50 yard line`;
  // "inside" = ke arah tengah lapangan, "outside" = ke arah goal line/end zone.
  const towardCenter = side === 1 ? offset > 0 : offset < 0;
  return `${fmtSteps(Math.abs(offset))} ${towardCenter ? "inside" : "outside"} ${label} yard line (Side ${side})`;
}

function verticalFootball(y: number, hash: HashStandard, precision: 0.5 | 1): string {
  const h = hashYards(hash);
  const refs = [
    { y: 0, name: "front side line" },
    { y: h.front, name: "front hash" },
    { y: h.back, name: "back hash" },
    { y: FOOTBALL.height, name: "back side line" },
  ];
  // Tie → referensi pertama dalam urutan (front lebih dulu).
  const ref = refs.reduce((best, r) => (Math.abs(y - r.y) < Math.abs(y - best.y) - 1e-9 ? r : best));
  const offset = roundSteps(yardsToSteps(y - ref.y), precision);
  if (offset === 0) return `On ${ref.name}`;
  return `${fmtSteps(Math.abs(offset))} ${offset > 0 ? "behind" : "in front of"} ${ref.name}`;
}

/** Konversi koordinat lapangan (yard) ke notasi marching, step size 8-to-5. */
export function toNotation(p: Point, field: FieldRef = "football", opts: NotationOptions = {}): Notation {
  const precision = opts.stepPrecision ?? 0.5;
  if (fieldKind(field) === "football") {
    return { x: horizontalFootball(p.x, precision), y: verticalFootball(p.y, opts.hash ?? "college", precision) };
  }
  // Indoor/custom: relatif ke area kerja (area tim bila ada, kalau tidak seluruh lantai).
  const b = fieldBounds(field);
  const sy = roundSteps(yardsToSteps(p.y - b.y), precision);
  const y = sy === 0 ? "On front edge" : `${fmtSteps(Math.abs(sy))} ${sy > 0 ? "behind" : "in front of"} front edge`;
  // Ada garis panduan: acuan = garis terdekat ("2 steps left of line B (right)").
  const guides = typeof field === "string" ? [] : guideLines(field);
  if (guides.length > 0) {
    const g = guides.reduce((best, c) => (Math.abs(p.x - c.x) < Math.abs(p.x - best.x) - 1e-9 ? c : best));
    const name = g.side === "center" ? "A" : `${g.label} (${g.side})`;
    const sx = roundSteps(yardsToSteps(p.x - g.x), precision);
    return { x: sx === 0 ? `On line ${name}` : `${fmtSteps(Math.abs(sx))} ${sx > 0 ? "right" : "left"} of line ${name}`, y };
  }
  const sx = roundSteps(yardsToSteps(p.x - b.x), precision);
  return {
    x: sx === 0 ? "On left edge" : `${fmtSteps(Math.abs(sx))} ${sx > 0 ? "from" : "outside"} left edge`,
    y,
  };
}

export function formatNotation(n: Notation): string {
  return `${n.x}, ${n.y}`;
}
