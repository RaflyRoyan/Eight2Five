import type { Point, Positions } from "../model";
import { clonePositions } from "./geometry";
import { arcShape, bezierShape, blockShape, circleShape, freehandShape, lineShape, polygonShape, spiralShape } from "./shapes";

export type ShapeToolId = "line" | "arc" | "circle" | "block" | "bezier" | "freehand" | "spiral" | "polygon";
export const SHAPE_TOOLS: readonly ShapeToolId[] = ["line", "arc", "circle", "block", "bezier", "freehand", "spiral", "polygon"];

export interface ShapeToolSettings {
  /** Sapuan busur (derajat). */
  arcSweepDeg: number;
  blockRows: number;
  blockCols: number;
  bezierKind: "quadratic" | "cubic";
  /** Lengkungan bezier sebagai pecahan panjang garis awal→akhir (0 = lurus). Boleh negatif (sisi lain). */
  bezierBulge: number;
  /** Putaran spiral. */
  spiralTurns: number;
  /** Jumlah sisi poligon (3..24). */
  polygonSides: number;
  /** Jenis sketsa untuk alat Sketsa. */
  sketchKind: "line" | "free" | "circle";
}

export const DEFAULT_TOOL_SETTINGS: ShapeToolSettings = { arcSweepDeg: 180, blockRows: 2, blockCols: 5, bezierKind: "quadratic", bezierBulge: 0.5, spiralTurns: 2, polygonSides: 5, sketchKind: "line" };

export interface Gesture {
  start: Point;
  end: Point;
  /** Hanya freehand: titik yang dilewati kursor (termasuk start). */
  path?: Point[];
}

/** Titik kontrol bezier dari garis awal→akhir + lengkung (kontrol di sisi kiri arah gambar jika bulge > 0). */
export function bezierControlPoints(start: Point, end: Point, kind: "quadratic" | "cubic", bulge: number): Point[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const nx = -dy * bulge; // normal kiri (tegak lurus) × panjang × bulge
  const ny = dx * bulge;
  if (kind === "quadratic") return [start, { x: start.x + dx / 2 + nx, y: start.y + dy / 2 + ny }, end];
  return [
    start,
    { x: start.x + dx / 3 + nx, y: start.y + dy / 3 + ny },
    { x: start.x + (2 * dx) / 3 + nx, y: start.y + (2 * dy) / 3 + ny },
    end,
  ];
}

/**
 * Terjemahkan gestur drag menjadi posisi baru. Drag: busur & lingkaran = titik awal pusat, jarak ke kursor = radius,
 * arah kursor = sudut awal. Blok = dua sudut berlawanan. Garis/bezier = titik awal→akhir. Freehand = jalur kursor.
 */
export function shapeFromGesture(tool: ShapeToolId, positions: Positions, ids: string[], g: Gesture, s: ShapeToolSettings): Positions {
  const radius = Math.hypot(g.end.x - g.start.x, g.end.y - g.start.y);
  const angle = (Math.atan2(g.end.y - g.start.y, g.end.x - g.start.x) * 180) / Math.PI;
  switch (tool) {
    case "line":
      return lineShape(positions, { ids, from: g.start, to: g.end });
    case "arc":
      return arcShape(positions, { ids, center: g.start, radius, startAngleDeg: angle, sweepDeg: s.arcSweepDeg });
    case "circle":
      return circleShape(positions, { ids, center: g.start, radius, startAngleDeg: angle });
    case "block":
      return blockShape(positions, { ids, a: g.start, b: g.end, rows: s.blockRows, cols: s.blockCols });
    case "bezier":
      return bezierShape(positions, { ids, points: bezierControlPoints(g.start, g.end, s.bezierKind, s.bezierBulge) });
    case "spiral":
      return spiralShape(positions, { ids, center: g.start, radius, startAngleDeg: angle, turns: s.spiralTurns });
    case "polygon":
      return polygonShape(positions, { ids, center: g.start, radius, startAngleDeg: angle, sides: s.polygonSides });
    case "freehand":
      return freehandShape(positions, { ids, path: g.path ?? [g.start, g.end] });
    default:
      return clonePositions(positions);
  }
}
