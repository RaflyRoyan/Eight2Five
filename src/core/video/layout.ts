import { getFieldSpec, type FieldRef } from "../field";
import type { Point } from "../model";

export interface VideoLayout {
  width: number;
  height: number;
  /** Tinggi strip header (nama show/set/count) di atas lapangan, px. */
  headerHeight: number;
  /** px per yard */
  scale: number;
  /** Pojok kiri-atas lapangan, px. */
  originX: number;
  originY: number;
  fieldW: number;
  fieldH: number;
}

/** Lapangan diskalakan agar muat di bawah header, di tengah. */
export function computeVideoLayout(width: number, height: number, fieldType: FieldRef): VideoLayout {
  const { width: fieldW, height: fieldH } = getFieldSpec(fieldType);
  const headerHeight = Math.round(height * 0.1);
  const margin = Math.round(height * 0.025);
  const availW = width - 2 * margin;
  const availH = height - headerHeight - 2 * margin;
  const scale = Math.min(availW / fieldW, availH / fieldH);
  return {
    width,
    height,
    headerHeight,
    scale,
    originX: (width - fieldW * scale) / 2,
    originY: headerHeight + margin + (availH - fieldH * scale) / 2,
    fieldW,
    fieldH,
  };
}

/** Yard -> piksel. y=0 (sideline depan) di BAWAH lapangan, sama seperti editor/PDF. */
export function yardToPixel(l: VideoLayout, p: Point): Point {
  return { x: l.originX + p.x * l.scale, y: l.originY + (l.fieldH - p.y) * l.scale };
}
