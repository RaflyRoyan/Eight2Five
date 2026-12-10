import type { Performer, PerformerGroup, PerformerShape, Point } from "./model";

export const PERFORMER_SHAPES: readonly PerformerShape[] = ["circle", "square", "triangle", "diamond", "cross"];

export const PERFORMER_SHAPE_LABELS: Record<PerformerShape, string> = {
  circle: "Lingkaran",
  square: "Kotak",
  triangle: "Segitiga",
  diamond: "Belah ketupat",
  cross: "Silang (+)",
};

export const isPerformerShape = (v: unknown): v is PerformerShape => typeof v === "string" && (PERFORMER_SHAPES as readonly string[]).includes(v);

/**
 * Titik sudut bentuk performer relatif ke pusat, y ke BAWAH (sistem layar/halaman), untuk lingkaran berjari-jari `r`.
 * Lingkaran = array kosong (digambar sebagai lingkaran). Bentuk lain dibuat sebanding agar luas visualnya mirip lingkaran.
 */
export function performerOutline(shape: PerformerShape, r: number): Point[] {
  switch (shape) {
    case "square": {
      const a = 0.88 * r;
      return [{ x: -a, y: -a }, { x: a, y: -a }, { x: a, y: a }, { x: -a, y: a }];
    }
    case "diamond": {
      const a = 1.25 * r;
      return [{ x: 0, y: -a }, { x: a, y: 0 }, { x: 0, y: a }, { x: -a, y: 0 }];
    }
    case "triangle":
      return [{ x: 0, y: -1.2 * r }, { x: 1.1 * r, y: 0.8 * r }, { x: -1.1 * r, y: 0.8 * r }];
    case "cross": {
      const w = 0.4 * r;
      const l = 1.15 * r;
      return [
        { x: -w, y: -l }, { x: w, y: -l }, { x: w, y: -w }, { x: l, y: -w }, { x: l, y: w }, { x: w, y: w },
        { x: w, y: l }, { x: -w, y: l }, { x: -w, y: w }, { x: -l, y: w }, { x: -l, y: -w }, { x: -w, y: -w },
      ];
    }
    default:
      return [];
  }
}

/** Bentuk performer = bentuk grupnya; tanpa grup atau grup tanpa bentuk = lingkaran. */
export function shapeOfPerformer(p: Pick<Performer, "groupId">, groups: readonly PerformerGroup[]): PerformerShape {
  if (!p.groupId) return "circle";
  return groups.find((g) => g.id === p.groupId)?.shape ?? "circle";
}
