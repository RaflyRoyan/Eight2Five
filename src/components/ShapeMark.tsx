import { Circle, Line } from "react-konva";
import { performerOutline } from "../core/performerShape";
import type { PerformerShape } from "../core/model";

interface Props {
  shape: PerformerShape;
  radius: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  dash?: number[];
}

/** Titik performer sesuai bentuk grup (lingkaran, kotak, segitiga, belah ketupat, silang). Pusat di (0,0). */
export function ShapeMark({ shape, radius, fill, stroke, strokeWidth, dash }: Props) {
  const pts = performerOutline(shape, radius);
  if (pts.length === 0) return <Circle radius={radius} fill={fill} stroke={stroke} strokeWidth={strokeWidth} dash={dash} />;
  return <Line points={pts.flatMap((p) => [p.x, p.y])} closed lineJoin="round" fill={fill} stroke={stroke} strokeWidth={strokeWidth} dash={dash} />;
}
