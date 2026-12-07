/** Layer render: satu-satunya tempat konversi yard → pixel. y dibalik: sideline depan (y=0) di bawah layar. */
import { FOOTBALL, getFieldSpec, type FieldRef, type Point } from "../core";

export const PX_PER_YARD = 10;

export function fieldPixelSize(type: FieldRef) {
  const f = getFieldSpec(type);
  return { w: f.width * PX_PER_YARD, h: f.height * PX_PER_YARD };
}

export function yardToPx(p: Point, type: FieldRef): Point {
  const f = getFieldSpec(type);
  return { x: p.x * PX_PER_YARD, y: (f.height - p.y) * PX_PER_YARD };
}

export function pxToYard(p: Point, type: FieldRef): Point {
  const f = getFieldSpec(type);
  return { x: p.x / PX_PER_YARD, y: f.height - p.y / PX_PER_YARD };
}

export const FOOTBALL_HEIGHT = FOOTBALL.height;
