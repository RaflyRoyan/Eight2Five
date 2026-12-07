import { fieldBounds, type FieldRef } from "./field";
import { MAX_GUIDES_PER_SIDE } from "./guides";
import type { DrillSet, FieldConfig } from "./model";

/** Pesan error (Indonesia) untuk konfigurasi lapangan; kosong = valid. Murni. */
export function validateFieldConfig(f: FieldConfig): string[] {
  const errors: string[] = [];
  const pos = (v: number) => Number.isFinite(v) && v > 0;
  if (!pos(f.width) || !pos(f.height)) errors.push("Panjang dan lebar lapangan harus lebih dari 0.");
  const a = f.teamArea;
  if (a) {
    if (!pos(a.width) || !pos(a.height)) errors.push("Ukuran area tim harus lebih dari 0.");
    else if (a.x < -1e-9 || a.y < -1e-9 || a.x + a.width > f.width + 1e-9 || a.y + a.height > f.height + 1e-9) {
      errors.push("Area tim harus berada di dalam lapangan.");
    }
  }
  const g = f.guides;
  if (g) {
    if (!Number.isInteger(g.count) || g.count < 0 || g.count > MAX_GUIDES_PER_SIDE) errors.push(`Jumlah garis per sisi harus 0 sampai ${MAX_GUIDES_PER_SIDE}.`);
    if (!pos(g.spacing)) errors.push("Jarak antar garis harus lebih dari 0.");
  }
  return errors;
}

/** Jumlah performer yang minimal di satu set berada di luar area kerja (area tim atau lapangan). */
export function performersOutside(sets: readonly DrillSet[], field: FieldRef): number {
  const b = fieldBounds(field);
  const out = new Set<string>();
  const eps = 1e-9;
  for (const s of sets) {
    for (const [id, p] of Object.entries(s.positions)) {
      if (p.x < b.x - eps || p.x > b.x + b.width + eps || p.y < b.y - eps || p.y > b.y + b.height + eps) out.add(id);
    }
  }
  return out.size;
}
