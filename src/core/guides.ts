import { getFieldSpec } from "./field";
import type { FieldConfig } from "./model";

export const MAX_GUIDES_PER_SIDE = 25;

export interface GuideLine {
  /** "A" di tengah, lalu "B", "C", ... */
  label: string;
  side: "center" | "left" | "right";
  /** Posisi x, yard. */
  x: number;
}

const letter = (i: number): string => String.fromCharCode(65 + i);

/** Tengah garis panduan: tengah area tim bila ada, kalau tidak tengah lapangan. */
export function guideCenterX(field: FieldConfig): number {
  return field.teamArea ? field.teamArea.x + field.teamArea.width / 2 : getFieldSpec(field).width / 2;
}

/**
 * Garis panduan: A di tengah; B, C, ... berpasangan di kiri dan kanan dengan jarak seragam.
 * Garis yang jatuh di luar lapangan dibuang. Urut dari kiri ke kanan.
 */
export function guideLines(field: FieldConfig): GuideLine[] {
  const g = field.guides;
  if (!g || !(g.spacing > 0)) return [];
  const cx = guideCenterX(field);
  const { width } = getFieldSpec(field);
  const n = Math.min(MAX_GUIDES_PER_SIDE, Math.max(0, Math.floor(g.count)));
  const out: GuideLine[] = [];
  for (let i = n; i >= 1; i--) out.push({ label: letter(i), side: "left", x: cx - i * g.spacing });
  out.push({ label: "A", side: "center", x: cx });
  for (let i = 1; i <= n; i++) out.push({ label: letter(i), side: "right", x: cx + i * g.spacing });
  return out.filter((l) => l.x >= -1e-9 && l.x <= width + 1e-9);
}
