import { Circle, Rect, Text } from "react-konva";
import { propSize, type Prop } from "../core";
import { PX_PER_YARD as P } from "../render/coords";

/** Bentuk visual satu properti, berpusat di (0,0) milik Group induk. Dipakai editor dan layer playback. */
export function PropShapeNode({ prop, selected = false }: { prop: Prop; selected?: boolean }) {
  const { width, height } = propSize(prop);
  const w = width * P;
  const h = height * P;
  const common = {
    fill: prop.color,
    opacity: 0.55,
    stroke: selected ? "#ffffff" : prop.color,
    strokeWidth: selected ? 3 : 1.5,
    dash: selected ? [8, 5] : undefined,
  };
  return (
    <>
      {prop.shape === "circle" ? <Circle radius={w / 2} {...common} /> : <Rect x={-w / 2} y={-h / 2} width={w} height={h} {...common} />}
      <Text
        text={prop.label}
        x={-w / 2}
        y={-6}
        width={w}
        align="center"
        wrap="none"
        ellipsis
        fontSize={12}
        fontStyle="bold"
        fill="#ffffff"
        listening={false}
      />
    </>
  );
}
