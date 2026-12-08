/**
 * Model halaman vektor murni. Koordinat halaman dalam POINT (1/72 inci), origin KIRI-ATAS, y ke bawah.
 * Renderer (pdf-lib) hanya menerjemahkan primitif ini; tidak ada logika bisnis di sana.
 */
import type { PaperSize } from "../contracts";

export type Align = "left" | "center" | "right";

interface Common {
  /** Penanda semantik untuk test/inspeksi (mis. "performer", "ghost"). */
  tag?: string;
  opacity?: number;
}
export type LinePrimitive = Common & { kind: "line"; x1: number; y1: number; x2: number; y2: number; width: number; color: string; dash?: number[] };
export type RectPrimitive = Common & { kind: "rect"; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; strokeWidth?: number };
export type CirclePrimitive = Common & { kind: "circle"; cx: number; cy: number; r: number; fill?: string; stroke?: string; strokeWidth?: number };
/** `y` = garis dasar (baseline) teks. */
export type TextPrimitive = Common & { kind: "text"; x: number; y: number; text: string; size: number; bold?: boolean; align?: Align; color: string };
/** Poligon tertutup (titik halaman, origin kiri-atas). */
export type PolygonPrimitive = Common & { kind: "polygon"; points: Array<{ x: number; y: number }>; fill?: string; stroke?: string; strokeWidth?: number };
export type Primitive = LinePrimitive | RectPrimitive | CirclePrimitive | TextPrimitive | PolygonPrimitive;

export type PageKind = "drill-chart" | "dot-book" | "production-sheet" | "notice";

export interface PageModel {
  width: number;
  height: number;
  kind: PageKind;
  items: Primitive[];
  meta?: { setIndex?: number; performerId?: string };
}

/** Landscape, point. */
export const PAPER_POINTS: Record<PaperSize, { width: number; height: number }> = {
  A4: { width: 841.89, height: 595.28 },
  Letter: { width: 792, height: 612 },
};

export const PAGE_MARGIN = 30;

/** Estimasi lebar teks Helvetica (konservatif 0.55 em/karakter) untuk pemotongan tanpa pdf-lib. */
export function estimateTextWidth(text: string, size: number): number {
  return text.length * size * 0.55;
}

/** Potong dengan "..." agar muat dalam maxWidth (estimasi). */
export function fitText(text: string, maxWidth: number, size: number): string {
  if (estimateTextWidth(text, size) <= maxWidth) return text;
  const maxChars = Math.max(1, Math.floor(maxWidth / (size * 0.55)) - 3);
  return text.slice(0, maxChars) + "...";
}
