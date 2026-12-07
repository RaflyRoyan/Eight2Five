import { fieldBounds, type FieldRef } from "./field";
import type { DrillSet, Point, Prop, PropPlacement, PropShape, Show } from "./model";
import { newId } from "./ops";
import { sortedSets } from "./playback/positionAt";

const PROP_COLORS = ["#a78bfa", "#38bdf8", "#fb923c", "#4ade80", "#f472b6", "#facc15"];

/** Ukuran bawaan (yard) per bentuk. */
export const DEFAULT_PROP_SIZE: Record<PropShape, { width: number; height: number }> = {
  rect: { width: 6, height: 3 },
  square: { width: 4, height: 4 },
  circle: { width: 4, height: 4 },
};

/** Ukuran efektif: persegi dan lingkaran selalu height = width. */
export function propSize(p: Pick<Prop, "shape" | "width" | "height">): { width: number; height: number } {
  return p.shape === "rect" ? { width: p.width, height: p.height } : { width: p.width, height: p.width };
}

/** Empat sudut persegi panjang/persegi (yard), searah jarum jam dari kiri-bawah sebelum rotasi; rotasi derajat berlawanan jarum jam di sekitar pusat. */
export function propCorners(p: Pick<Prop, "shape" | "width" | "height">, at: PropPlacement): Point[] {
  const { width, height } = propSize(p);
  const rad = (at.rotation * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [
    [-width / 2, -height / 2],
    [-width / 2, height / 2],
    [width / 2, height / 2],
    [width / 2, -height / 2],
  ].map(([dx, dy]) => ({ x: at.x + dx * c - dy * s, y: at.y + dx * s + dy * c }));
}

const copy = (p: PropPlacement): PropPlacement => ({ x: p.x, y: p.y, rotation: p.rotation });

/**
 * Posisi properti pada count (sama dengan aturan performer: transisi selama durationCounts set asal,
 * lalu hold). x, y, dan rotasi diinterpolasi linear (rotasi tidak dipendekkan: 0 → 360 berputar penuh).
 * Properti yang hanya ada di satu sisi transisi diam di tempatnya.
 */
export function propsAt(show: Pick<Show, "sets">, rawCount: number): Record<string, PropPlacement> {
  const sets = sortedSets(show);
  if (sets.length === 0) return {};
  const count = Number.isFinite(rawCount) ? rawCount : 0;
  const placements = (s: DrillSet) => s.propPlacements ?? {};
  const all = (m: Record<string, PropPlacement>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, copy(v)]));
  if (count <= sets[0].startCount) return all(placements(sets[0]));
  let lo = 0;
  let hi = sets.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (sets[mid].startCount <= count) lo = mid;
    else hi = mid - 1;
  }
  if (lo === sets.length - 1) return all(placements(sets[lo]));
  const from = sets[lo];
  const to = sets[lo + 1];
  const t = from.durationCounts > 0 ? Math.min(1, Math.max(0, (count - from.startCount) / from.durationCounts)) : 1;
  const a = placements(from);
  const b = placements(to);
  const out: Record<string, PropPlacement> = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const pa = a[id];
    const pb = b[id];
    if (!pa || !pb) out[id] = copy((pa ?? pb)!);
    else out[id] = { x: pa.x + (pb.x - pa.x) * t, y: pa.y + (pb.y - pa.y) * t, rotation: pa.rotation + (pb.rotation - pa.rotation) * t };
  }
  return out;
}

// ---- operasi (murni, immutable) ----

/** Tambah properti di tengah area kerja; muncul di set aktif dan semua set sesudahnya (seperti performer). */
export function addProp(show: Show, setId: string, field: FieldRef, shape: PropShape, id = newId("prop")): Show {
  const b = fieldBounds(field);
  const size = DEFAULT_PROP_SIZE[shape];
  const n = show.props.length + 1;
  const prop: Prop = { id, label: `Properti ${n}`, shape, width: size.width, height: size.height, color: PROP_COLORS[(n - 1) % PROP_COLORS.length] };
  const idx = show.sets.findIndex((s) => s.id === setId);
  // Properti ke-n digeser ke samping agar tidak menumpuk (0, +8, -8, +16, -16 yd).
  const shift = [0, 8, -8, 16, -16][(n - 1) % 5];
  const at: PropPlacement = { x: b.x + b.width / 2 + shift, y: b.y + b.height / 2, rotation: 0 };
  return {
    ...show,
    props: [...show.props, prop],
    sets: show.sets.map((s, i) => (i >= idx ? { ...s, propPlacements: { ...(s.propPlacements ?? {}), [id]: copy(at) } } : s)),
  };
}

export function updateProp(show: Show, id: string, patch: Partial<Omit<Prop, "id">>): Show {
  return { ...show, props: show.props.map((p) => (p.id === id ? { ...p, ...patch } : p)) };
}

/** Pindah/putar properti pada satu set. */
export function moveProp(show: Show, setId: string, id: string, patch: Partial<PropPlacement>): Show {
  return {
    ...show,
    sets: show.sets.map((s) => {
      const cur = s.propPlacements?.[id];
      if (s.id !== setId || !cur) return s;
      return { ...s, propPlacements: { ...s.propPlacements, [id]: { ...cur, ...patch } } };
    }),
  };
}

export function deleteProp(show: Show, id: string): Show {
  return {
    ...show,
    props: show.props.filter((p) => p.id !== id),
    sets: show.sets.map((s) => {
      if (!s.propPlacements?.[id]) return s;
      const { [id]: _gone, ...rest } = s.propPlacements;
      return { ...s, propPlacements: rest };
    }),
  };
}
